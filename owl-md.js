/* AI 回覆的 Markdown → 排版後的網頁內容。
   AI 的輸出不可信任:全程用 DOM 建立固定幾種標籤、文字一律用文字節點,回覆裡的 HTML 只會原樣顯示。 */
(function () {
  'use strict';
  const el = (tag, cls) => { const e = document.createElement(tag); if (cls) e.className = cls; return e; };

  // 行內:`程式碼`、**粗體**、*斜體*、~~刪除線~~、[連結](https://…)、<br>
  const INLINE = /(`+)([\s\S]*?[^`])\1(?!`)|\*\*(?=\S)([\s\S]*?\S)\*\*|__(?=\S)([\s\S]*?\S)__|~~(?=\S)([\s\S]*?\S)~~|\*(?=[^\s*])([^*\n]*?[^\s*])\*(?!\*)|\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)|<br\s*\/?>/i;
  function inline(parent, text, depth) {
    let rest = text;
    while (rest) {
      const m = depth < 5 ? rest.match(INLINE) : null;
      if (!m) { parent.append(rest); return; }
      if (m.index) parent.append(rest.slice(0, m.index));
      if (m[2] !== undefined) { const c = el('code'); c.textContent = m[2]; parent.append(c); }
      else if (m[3] !== undefined || m[4] !== undefined) { const b = el('strong'); inline(b, m[3] !== undefined ? m[3] : m[4], depth + 1); parent.append(b); }
      else if (m[5] !== undefined) { const d = el('del'); inline(d, m[5], depth + 1); parent.append(d); }
      else if (m[6] !== undefined) { const i = el('em'); inline(i, m[6], depth + 1); parent.append(i); }
      else if (m[7] !== undefined) { const a = el('a'); a.href = m[8]; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.title = m[8]; inline(a, m[7], depth + 1); parent.append(a); }
      else parent.append(el('br'));
      rest = rest.slice(m.index + m[0].length);
    }
  }

  const ITEM = /^(\s*)([-*+•]|\d{1,3}[.)])\s+(.*)$/;
  const cells = (line) => line.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
  const isDivider = (line) => !!line && line.includes('-') && /^\s*\|?[\s:|-]+\|?\s*$/.test(line) && line.includes('|');

  function render(source) {
    const root = el('div', 'md');
    const lines = String(source || '').replace(/\r\n?/g, '\n').split('\n');
    let para = [], lists = []; // lists:目前開著的清單,依縮排深度
    const flush = () => {
      if (!para.length) return;
      const p = el('p');
      para.forEach((t, i) => { if (i) p.append(el('br')); inline(p, t, 0); });
      root.append(p); para = [];
    };
    const endLists = () => { lists = []; };

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const fence = line.match(/^\s*(```|~~~)\s*([\w+#.-]*)/);
      if (fence) {
        flush();
        const code = [];
        while (++i < lines.length && !lines[i].trim().startsWith(fence[1])) code.push(lines[i]);
        const pre = el('pre'), c = el('code'); c.textContent = code.join('\n'); pre.append(c);
        const host = lists.length && /^\s/.test(line) ? lists[lists.length - 1].last : root;
        host.append(pre);
        if (host === root) endLists();
        continue;
      }
      if (!line.trim()) { flush(); continue; }

      const h = line.match(/^\s{0,3}(#{1,6})\s+(.*?)\s*#*$/);
      if (h) { flush(); endLists(); const t = el('div', 'md-h md-h' + Math.min(h[1].length, 4)); t.setAttribute('role', 'heading'); inline(t, h[2], 0); root.append(t); continue; }
      if (/^\s{0,3}([-*_])(\s*\1){2,}\s*$/.test(line)) { flush(); endLists(); root.append(el('hr')); continue; }

      if (line.includes('|') && isDivider(lines[i + 1])) {
        flush(); endLists();
        const wrap = el('div', 'md-tw'), table = el('table'), head = el('tr');
        cells(line).forEach((c) => { const th = el('th'); inline(th, c, 0); head.append(th); });
        const thead = el('thead'), body = el('tbody'); thead.append(head); table.append(thead, body);
        i++;
        while (i + 1 < lines.length && lines[i + 1].includes('|') && lines[i + 1].trim()) {
          const tr = el('tr');
          cells(lines[++i]).forEach((c) => { const td = el('td'); inline(td, c, 0); tr.append(td); });
          body.append(tr);
        }
        wrap.append(table); root.append(wrap); continue;
      }

      const q = line.match(/^\s{0,3}>\s?(.*)$/);
      if (q) {
        flush(); endLists();
        let box = root.lastElementChild;
        if (!box || box.tagName !== 'BLOCKQUOTE') { box = el('blockquote'); root.append(box); } else box.append(el('br'));
        inline(box, q[1], 0); continue;
      }

      const it = line.match(ITEM);
      if (it) {
        flush();
        const indent = it[1].replace(/\t/g, '    ').length, ordered = /\d/.test(it[2]);
        while (lists.length && indent < lists[lists.length - 1].indent) lists.pop();
        let top = lists[lists.length - 1];
        if (top && indent === top.indent && top.ordered !== ordered) { lists.pop(); top = lists[lists.length - 1]; }
        if (!top || indent > top.indent) {
          const list = el(ordered ? 'ol' : 'ul');
          if (ordered) list.start = parseInt(it[2], 10);
          (top && top.last ? top.last : root).append(list);
          top = { indent, ordered, list, last: null };
          lists.push(top);
        }
        const li = el('li'); inline(li, it[3], 0); top.list.append(li); top.last = li;
        continue;
      }

      // 清單項目的接續行
      if (lists.length && /^\s+/.test(line)) { const li = lists[lists.length - 1].last; li.append(el('br')); inline(li, line.trim(), 0); continue; }
      endLists();
      para.push(line.trim());
    }
    flush();
    return root;
  }

  const css = el('style');
  css.textContent = `
  .om .md{white-space:normal;line-height:1.65}
  .om .md>*:first-child{margin-top:0}.om .md>*:last-child{margin-bottom:0}
  .om .md p{margin:.45rem 0}
  .om .md ul,.om .md ol{margin:.3rem 0;padding-left:1.35rem}
  .om .md li{margin:.18rem 0}.om .md li>ul,.om .md li>ol{margin:.15rem 0}
  .om .md .md-h{font-weight:700;color:#5b3a1e;margin:.8rem 0 .35rem}
  .om .md .md-h1{font-size:1.2em}.om .md .md-h2{font-size:1.13em}.om .md .md-h3{font-size:1.06em}
  .om .md strong{color:#3d2712}
  .om .md code{background:#f1ebe0;color:#8a3b12;border-radius:4px;padding:.05em .35em;font:.9em ui-monospace,Menlo,Consolas,monospace;word-break:break-word}
  .om .md pre{background:#1f2430;color:#e6e6e6;border-radius:8px;padding:10px 12px;margin:.5rem 0;overflow:auto;white-space:pre}
  .om .md pre code{background:none;color:inherit;padding:0;word-break:normal;font-size:12.5px}
  .om .md blockquote{margin:.5rem 0;padding:.2rem .7rem;border-left:3px solid #c9a46a;color:#555;background:#faf7f2}
  .om .md .md-tw{overflow:auto;margin:.5rem 0}
  .om .md table{border-collapse:collapse;font-size:13px;min-width:100%}
  .om .md th,.om .md td{border:1px solid #d9cfbf;padding:4px 8px;text-align:left;vertical-align:top}
  .om .md th{background:#f1e8d8}
  .om .md hr{margin:.7rem 0}`;
  document.head.append(css);

  window.owlMd = (text) => render(text).outerHTML;
  window.owlMdNode = render;
})();
