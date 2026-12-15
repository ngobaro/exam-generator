import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { api } from './api';
import { figures, preview, writeText } from './preview';
import { Toolbar } from './tools';

const cache = new Map();
const failed = new Set();

export function Sheet({ latex, className = 'sheet', onChange }) {
  const [, redraw] = useState(0);
  const [formula, setFormula] = useState(null); // { i, value }
  const page = useRef(null), dialog = useRef(null), area = useRef(null), next = useRef(null);
  const { html, parts } = preview(latex, cache, !!onChange);

  useEffect(() => {
    const timer = setTimeout(async () => {
      for (const code of figures(latex).filter((c) => !cache.has(c) || failed.has(c))) {
        try {
          const r = await fetch(api('/api/svg'), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ tikz: code }) });
          const data = await r.json().catch(() => ({}));
          if (!r.ok || !data.svg) throw new Error(data.message || 'Mã hình bị lỗi, hãy sửa hoặc vẽ lại.');
          cache.set(code, data.svg);
          failed.delete(code);
        } catch (e) {
          failed.add(code); // hình lỗi sẽ được vẽ lại ở lần sửa kế tiếp, không giữ lỗi mãi
          cache.set(code, e instanceof TypeError ? 'Chưa vẽ được: backend chưa chạy.' : String(e.message).replace(/&/g, '&amp;').replace(/</g, '&lt;'));
        }
        redraw((n) => n + 1);
      }
    }, 700);
    return () => clearTimeout(timer);
  }, [latex]);

  // Sửa xong một đoạn rồi bấm sang đoạn khác thì giữ con trỏ ở đoạn mới
  useLayoutEffect(() => {
    if (next.current !== null) page.current.querySelector(`.text[data-i="${next.current}"]`)?.focus();
    next.current = null;
  }, [html]);

  function commit(e) {
    const el = e.target;
    if (!onChange || !el.classList.contains('text')) return;
    const part = parts[el.dataset.i];
    const result = writeText(latex, part, el.textContent);
    if (result === latex) return;
    next.current = e.relatedTarget?.dataset?.i ?? null;
    onChange(result);
  }

  function pick(e) {
    const el = e.target.closest('.formula');
    if (!el) return;
    setFormula({ i: el.dataset.i, value: parts[el.dataset.i].source });
    dialog.current.showModal();
  }

  function save() {
    const { start, end } = parts[formula.i];
    onChange(latex.slice(0, start) + area.current.value + latex.slice(end));
    dialog.current.close();
  }

  return (
    <>
      <article ref={page} className={className} onBlur={commit} onClick={pick}
        onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur(); } }}
        dangerouslySetInnerHTML={{ __html: html }} />
      {onChange && (
        <dialog ref={dialog} onClose={() => setFormula(null)}>
          {formula && (
            <>
              <p>Sửa công thức: thay các chữ a, b, x, y bằng số của bạn.</p>
              <textarea ref={area} rows="3" value={formula.value} onChange={(e) => setFormula({ ...formula, value: e.target.value })} />
              <Sheet className="sheet mini" latex={`$$${formula.value}$$`} />
              <Toolbar box={area} mathOnly />
              <button className="key draw" onClick={save}>Lưu</button>
              <button className="key" onClick={() => dialog.current.close()}>Hủy</button>
            </>
          )}
        </dialog>
      )}
    </>
  );
}