import { useEffect, useState } from 'react';

// Thông báo kết thúc bằng "…" thì hiện vòng xoay, thanh chạy ngang và số giây đã chờ
export function Status({ text }) {
  const busy = text.endsWith('…');
  const [sec, setSec] = useState(0);
  useEffect(() => {
    if (!busy) return;
    setSec(0);
    const timer = setInterval(() => setSec((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [text, busy]);

  if (!busy) return <p role="status">{text}</p>;
  return (
    <div role="status" className="busy">
      <div className="busy-row"><span className="spinner" aria-hidden="true" /> {text} <b>{sec} giây</b></div>
      <div className="bar" aria-hidden="true"><i /></div>
      {sec >= 10 && <small>Máy chủ miễn phí có thể đang thức dậy, bạn đợi thêm một chút và đừng bấm lại.</small>}
    </div>
  );
}
