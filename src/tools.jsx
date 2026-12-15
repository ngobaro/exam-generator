import { useRef, useState } from 'react';
import { api } from './api';
import { Status } from './status';
import { Sheet } from './sheet';

// «...» là chữ mẫu để người dùng thay
const MATH = [
  ['Phân số', '\\frac{«a»}{«b»}'], ['Căn', '\\sqrt{«x»}'], ['Căn bậc 3', '\\sqrt[3]{«x»}'], ['Bình phương', '«x»^{2}'], ['Chỉ số dưới', '«x»_{1}'],
  ['Hệ phương trình', '\\begin{cases} «x + y = a» \\\\ x - y = b \\end{cases}'], ['Góc', '\\widehat{«ABC»}'], ['Độ °', '«60»^\\circ'], ['Tam giác', '\\triangle «ABC»'],
  ['Vuông góc ⊥', '«AB» \\perp CD'], ['Song song ∥', '«AB» \\parallel CD'], ['Vectơ', '\\overrightarrow{«AB»}'], ['≤', '«a» \\le b'], ['≥', '«a» \\ge b'],
  ['≠', '«a» \\ne b'], ['±', '«a» \\pm b'], ['×', '«a» \\times b'], ['π', '\\pi «r»^2'], ['Δ', '\\Delta = «b»^2 - 4ac'], ['⇒', '«a» \\Rightarrow b'], ['⇔', '«a» \\Leftrightarrow b'],
];
const TEXT = [
  ['Công thức $ $', '$«x + 1 = 0»$'], ['Đậm', '\\textbf{«chữ đậm»}'], ['Nghiêng', '\\textit{«chữ nghiêng»}'], ['Ý mới', '\\item «nội dung câu hỏi»'],
  ['Danh sách a, b', '\\begin{enumerate}[label=\\alph*)]\n  \\item «ý thứ nhất»\n  \\item ý thứ hai\n\\end{enumerate}'], ['Xuống đoạn', '\n\n«đoạn mới»'],
];

function insert(el, template, isMath) {
  el.focus();
  const { selectionStart: start, selectionEnd: end, value } = el;
  // Đang ở ngoài công thức thì tự bọc $...$
  const inside = (value.slice(0, start).match(/(?<!\\)\$/g)?.length ?? 0) % 2 === 1;
  let t = isMath && !inside ? `$${template}$` : template;
  const selected = value.slice(start, end);
  const slot = t.match(/«(.*?)»/);
  let from = null, length = 0;
  if (slot) {
    const word = selected || slot[1];
    from = start + slot.index;
    length = word.length;
    t = t.slice(0, slot.index) + word + t.slice(slot.index + slot[0].length);
  }
  document.execCommand('insertText', false, t); // giữ được Ctrl+Z
  if (from !== null) el.setSelectionRange(from, from + length); // bôi sẵn chữ mẫu, gõ là thay
}

export function Toolbar({ box, mathOnly }) {
  const group = (list, isMath) => list.map(([label, t]) => (
    <button key={label} className="key" title={t.replace(/[«»]/g, '')} onMouseDown={(e) => e.preventDefault()} onClick={() => insert(box.current, t, isMath)}>{label}</button>
  ));
  return <div className="keys">{!mathOnly && group(TEXT, false)}{group(MATH, !mathOnly)}</div>;
}

export const post = async (url, options) => {
  const r = await fetch(api(url), { method: 'POST', ...options });
  if (!r.ok) throw new Error((await r.json().catch(() => ({}))).message || 'Backend chưa chạy.');
  return r;
};

export function Figure({ box }) {
  const dialog = useRef(null);
  const [text, setText] = useState('');
  const [image, setImage] = useState(null);
  const [tikz, setTikz] = useState('');
  const [status, setStatus] = useState('');

  async function run(message, job) {
    setStatus(message);
    try { await job(); setStatus(''); } catch (e) { setStatus(e.message); }
  }

  const draw = () => run('AI đang vẽ…', async () => {
    const body = new FormData();
    body.append('description', text);
    if (image) body.append('files', image);
    const { tikz: code } = await (await post('/api/figure', { body })).json();
    setTikz(code);
  });

  function open() {
    const el = box.current;
    setText(el.value.slice(el.selectionStart, el.selectionEnd));
    dialog.current.showModal();
  }

  function add() {
    dialog.current.close();
    const el = box.current;
    const block = `\\begin{center}\n${tikz}\n\\end{center}`;
    // Ưu tiên thay ô "Chèn Hình" đầu tiên, nếu không có thì chèn tại con trỏ
    const empty = el.value.match(/\\begin\{center\}\\fbox\{\\parbox.*?\\end\{center\}/);
    const end = el.value.indexOf('\\end{document}');
    if (el.selectionStart !== el.selectionEnd) el.setSelectionRange(el.selectionEnd, el.selectionEnd); // vẽ ngay sau đoạn đã bôi đen
    else if (empty) el.setSelectionRange(empty.index, empty.index + empty[0].length);
    else if (end >= 0 && el.selectionStart > end) el.setSelectionRange(end, end);
    insert(el, block);
    const doc = el.value.indexOf('\\begin{document}');
    if (doc >= 0 && !el.value.includes('\\usetikzlibrary')) {
      el.setSelectionRange(doc, doc);
      insert(el, '\\usetikzlibrary{angles,quotes,patterns,calc,arrows.meta}\n');
    }
  }

  return (
    <>
      <button className="key draw" onClick={open}>AI vẽ hình minh họa</button>
      <dialog ref={dialog}>
        <label>Mô tả hình (hoặc bôi đen đề bài trước khi mở)
          <textarea rows="4" value={text} onChange={(e) => setText(e.target.value)} />
        </label>
        <label>Ảnh hình gốc (nếu có) <input type="file" accept="image/*" onChange={(e) => setImage(e.target.files[0])} /></label>
        <button className="key" onClick={draw}>Vẽ</button>
        <Status text={status} />
        {tikz && <textarea aria-label="Mã TikZ" rows="6" value={tikz} onChange={(e) => setTikz(e.target.value)} />}
        {tikz && <Sheet className="sheet mini" latex={tikz} />}
        <div>
          {tikz && <button className="key" onClick={add}>Chèn vào đề</button>}
          <button className="key" onClick={() => dialog.current.close()}>Đóng</button>
        </div>
      </dialog>
    </>
  );
}
