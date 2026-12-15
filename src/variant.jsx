import { useRef, useState } from 'react';
import { post } from './tools';
import { Status } from './status';
import { Sheet } from './sheet';

function put(el, from, to, text) {
  el.focus();
  el.setSelectionRange(from, to);
  document.execCommand('insertText', false, text); // giữ được Ctrl+Z
}

export function Variant({ box }) {
  const dialog = useRef(null);
  const [src, setSrc] = useState({ text: '', from: 0, to: 0 });
  const [mode, setMode] = useState('numbers');
  const [answers, setAnswers] = useState(true);
  const [result, setResult] = useState(null);
  const [status, setStatus] = useState('');

  function open() {
    const { value, selectionStart: from, selectionEnd: to } = box.current;
    const body = value.split('\\begin{document}').pop().split('\\end{document}')[0];
    setSrc({ text: from === to ? body : value.slice(from, to), from, to });
    setResult(null); setStatus('');
    dialog.current.showModal();
  }

  async function create() {
    setStatus('AI đang soạn…'); setResult(null);
    try {
      const r = await post('/api/variant', { headers: { 'content-type': 'application/json' }, body: JSON.stringify({ source: src.text, mode, answers }) });
      setResult(await r.json()); setStatus('');
    } catch (e) { setStatus(e.message); }
  }

  // Thêm vào cuối đề, hoặc thay đúng đoạn đã bôi đen
  function add(text, replace) {
    dialog.current.close();
    const el = box.current;
    if (replace) put(el, src.from, src.to, text);
    else {
      const end = el.value.indexOf('\\end{document}');
      const at = end < 0 ? el.value.length : end;
      put(el, at, at, `\n${text}\n\n`);
    }
    const doc = el.value.indexOf('\\begin{document}');
    if (doc >= 0 && text.includes('tikzpicture') && !el.value.includes('\\usetikzlibrary'))
      put(el, doc, doc, '\\usetikzlibrary{angles,quotes,patterns,calc,arrows.meta}\n');
  }

  return (
    <>
      <button className="key draw" onClick={open}>Tạo bài tương tự</button>
      <dialog ref={dialog}>
        <p>{src.from === src.to ? 'Đang dùng cả đề. Muốn làm từng bài thì đóng lại và bôi đen bài đó.' : 'Đang dùng đoạn bạn bôi đen.'}</p>
        <label>Cách tạo{' '}
          <select value={mode} onChange={(e) => setMode(e.target.value)}>
            <option value="numbers">Chỉ đổi số liệu</option>
            <option value="similar">Sáng tạo bài mới cùng dạng</option>
          </select>
        </label>
        <label><input type="checkbox" checked={answers} onChange={(e) => setAnswers(e.target.checked)} /> Kèm đáp án và lời giải</label>
        <button className="key" onClick={create} disabled={status === 'AI đang soạn…'}>Tạo</button>
        <Status text={status} />
        {result && (
          <>
            <textarea aria-label="Đề mới" rows="6" value={result.de} onChange={(e) => setResult({ ...result, de: e.target.value })} />
            <Sheet className="sheet mini" latex={result.de} />
            <button className="key" onClick={() => add(result.de, false)}>Thêm vào cuối đề</button>
            {src.from !== src.to && <button className="key" onClick={() => add(result.de, true)}>Thay đoạn đã chọn</button>}
            {result.dap_an && (
              <>
                <h3>Đáp án và lời giải</h3>
                <Sheet className="sheet mini" latex={result.dap_an} />
                <button className="key" onClick={() => add(`\\newpage\n\\begin{center}\\textbf{ĐÁP ÁN VÀ HƯỚNG DẪN CHẤM}\\end{center}\n${result.dap_an}`, false)}>Thêm đáp án vào cuối đề</button>
              </>
            )}
          </>
        )}
        <button className="key" onClick={() => dialog.current.close()}>Đóng</button>
      </dialog>
    </>
  );
}
