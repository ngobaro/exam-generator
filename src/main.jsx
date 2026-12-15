import { useRef, useState } from 'react';
import { Toolbar, Figure } from './tools';
import { createRoot } from 'react-dom/client';
import { api } from './api';
import { Status } from './status';
import { Variant } from './variant';
import { Sheet } from './sheet';
import 'katex/dist/katex.min.css';
import './style.css';

function App() {
  const [latex, setLatex] = useState(() => localStorage.getItem('latex') || '');
  const [pdf, setPdf] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const box = useRef(null);

  const edit = (v) => { setPdf(''); setLatex(v); localStorage.setItem('latex', v); };

  async function run(message, url, options, done) {
    setBusy(true); setStatus(message);
    try {
      const r = await fetch(api(url), { method: 'POST', ...options });
      if (!r.ok) throw new Error((await r.json().catch(() => ({}))).message || 'Backend chưa chạy.');
      await done(r);
      setStatus('Xong.');
    } catch (e) { setStatus(e.message); }
    setBusy(false);
  }

  function upload(e) {
    const body = new FormData();
    [...e.target.files].forEach((f) => body.append('files', f));
    e.target.value = '';
    run('AI đang đọc đề…', '/api/extract', { body }, async (r) => edit((await r.json()).latex));
  }

  const build = () => run('Đang xuất PDF…', '/api/compile',
    { headers: { 'content-type': 'application/json' }, body: JSON.stringify({ latex }) },
    async (r) => { URL.revokeObjectURL(pdf); setPdf(URL.createObjectURL(await r.blob())); });

  return (
    <>
      <header>
        <h1>Soạn đề thi</h1>
        <label className="button">Tải ảnh hoặc PDF đề
          <input type="file" multiple accept="image/*,application/pdf" disabled={busy} onChange={upload} />
        </label>
        <button onClick={build} disabled={busy || !latex}>Tạo PDF</button>
        {pdf && <button onClick={() => setPdf('')}>Về bản xem</button>}
        {!pdf && latex && <button onClick={() => window.print()}>In / lưu PDF từ bản xem</button>}
        {pdf && <a href={pdf} download="de-thi.pdf">Tải PDF về</a>}
      </header>
      <Status text={status} />
      <main>
        <textarea ref={box} aria-label="Mã LaTeX" spellCheck="false" value={latex} onChange={(e) => edit(e.target.value)}
          placeholder="Tải ảnh đề lên (chọn nhiều trang theo thứ tự), hoặc dán mã LaTeX vào đây." />
        {pdf ? <iframe title="Xem trước PDF" src={pdf} /> : <Sheet latex={latex} onChange={edit} />}
      </main>
      <footer>
        <Figure box={box} />
        <Variant box={box} />
        <Toolbar box={box} />
      </footer>
    </>
  );
}

createRoot(document.getElementById('root')).render(<App />);
