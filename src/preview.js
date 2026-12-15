import katex from 'katex';

export const figures = (latex) => latex.match(/\\begin\{tikzpicture\}[\s\S]*?\\end\{tikzpicture\}/g) ?? [];

// Hình | công thức | lệnh LaTeX. Phần nằm giữa các mục này là chữ thường, sửa được ở bản xem
const TOKEN = /(\\begin\{tikzpicture\}[\s\S]*?\\end\{tikzpicture\})|(\$\$[\s\S]*?\$\$|(?<!\\)\$(?:\\[\s\S]|[^$\\])*\$)|\\begin\{tabular\}.*|\\(?:begin|end)\{[^}]*\}(?:\[[^\]]*\])?|\\makebox\[[^\]]*\]|\\parbox(?:\[[^\]]*\])*\{[^}]*\}|\\[a-zA-Z]+|\\\\|\\[^%&#_]|[{}\n]|(?<!\\)&/g;

export function preview(latex, svgs, editable) {
  const begin = latex.indexOf('\\begin{document}');
  const from = begin < 0 ? 0 : begin + 16;
  const stop = latex.indexOf('\\end{document}');
  const to = stop < 0 ? latex.length : stop;
  const parts = [], math = [], figs = [];
  let s = '', last = from;

  const text = (end) => {
    const chunk = latex.slice(last, end);
    if (!chunk.trim()) { s += chunk; return; }
    s += `\u0001${parts.length}\u0002${chunk}\u0003`;
    parts.push({ start: last, end });
  };

  for (const m of latex.slice(from, to).matchAll(TOKEN)) {
    const at = from + m.index;
    text(at);
    last = at + m[0].length;
    if (m[1]) { s += `⟦${figs.length}⟧`; figs.push(m[1]); }
    else if (m[2]) {
      const d = m[2].startsWith('$$') ? 2 : 1;
      const source = m[2].slice(d, -d);
      const html = katex.renderToString(source, { displayMode: d === 2, throwOnError: false });
      s += `\u0004${math.length}\u0005`;
      math.push(editable ? `<span class="formula" data-i="${parts.length}" title="Bấm để sửa công thức">${html}</span>` : html);
      parts.push({ start: at + d, end: last - d, source, math: true });
    } else s += m[0];
  }
  text(to);

  s = s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/\\begin\{tabular\}.*\n([\s\S]*?)\\end\{tabular\}/g, (_, rows) => {
      const cells = rows.replace(/\\hdashline/g, '').trim().replace(/\\\\$/, '').split(/(?<!\\)&amp;/);
      return `<div class="head">${cells.map((c) => `<div>${c.trim()}</div>`).join('')}</div>`;
    })
    .replace(/\\fbox\{\\parbox(\[[^\]]*\])*\{[^}]*\}\{\\centering ([^}]*)\}\}/g, '<div class="figure">$2</div>')
    .replace(/\\makebox\[[^\]]*\]\{\\dotfill\}|\\dotfill/g, '<span class="dots"></span>');

  for (let old; old !== s; ) {
    old = s;
    s = s.replace(/\\(textbf|textit)\{([^{}]*)\}/g, (_, c, t) => (c === 'textbf' ? `<b>${t}</b>` : `<i>${t}</i>`));
  }

  const html = s
    .replace(/\\begin\{enumerate\}(\[[^\]]*\])?/g, (_, o) => (o?.includes('alph') ? '<ol type="a">' : '<ol>'))
    .replace(/\\end\{enumerate\}/g, '</ol>')
    .replace(/\\begin\{itemize\}/g, '<ul>').replace(/\\end\{itemize\}/g, '</ul>')
    .replace(/\\begin\{center\}/g, '<div class="center">').replace(/\\end\{center\}/g, '</div>')
    .replace(/\\item\b/g, '<li>')
    .replace(/\\newpage\b/g, '<hr>')
    .replace(/\\newline\b|\\\\/g, '<br>')
    .replace(/\\(noindent|medskip|bigskip|smallskip|large|centering|par)\b/g, '')
    .replace(/\\([%#_$]|&amp;)/g, '$1')
    .replace(/\\ /g, ' ')
    .replace(/---/g, '—').replace(/--/g, '–')
    .replace(/[{}]/g, '')
    .replace(/\n\s*\n/g, '<span class="par"></span>')
    .replace(/\u0001(\d+)\u0002/g, editable ? '<span class="text" contenteditable="true" spellcheck="false" data-i="$1">' : '<span>')
    .replace(/\u0003/g, '</span>')
    .replace(/\u0004(\d+)\u0005/g, (_, i) => math[i])
    .replace(/⟦(\d+)⟧/g, (_, i) => `<div class="drawing">${svgs.get(figs[i]) ?? 'Đang vẽ hình…'}</div>`);

  return { html, parts };
}

// Ghi chữ vừa sửa ở bản xem trở lại đúng chỗ trong mã LaTeX
export function writeText(latex, { start, end }, typed) {
  const old = latex.slice(start, end);
  const clean = typed.replace(/\u00a0/g, ' ').replace(/[\\{}^~\n]/g, '').replace(/[%&#_$]/g, '\\$&')
    .replace(/—/g, '---').replace(/–/g, '--').trim();
  return latex.slice(0, start) + old.match(/^\s*/)[0] + clean + old.match(/\s*$/)[0] + latex.slice(end);
}
