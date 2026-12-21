import { useEffect, useState } from 'react';
import { api } from '../lib/api'; // đổi thành helper gọi API (có token) của bạn

export default function ReviewPanel({ topicId }) {
  const [items, setItems] = useState([]);
  const [idx, setIdx] = useState(0);
  const [q, setQ] = useState(null);        // câu đang hiển thị (gốc hoặc biến thể)
  const [variant, setVariant] = useState(null);
  const [result, setResult] = useState(null);
  const [startAt, setStartAt] = useState(Date.now());

  useEffect(() => {
    api.get(`/api/review/suggestions?limit=10${topicId ? `&topicId=${topicId}` : ''}`)
      .then((r) => setItems(r.items));
  }, [topicId]);

  const cur = items[idx];

  useEffect(() => {
    setResult(null);
    setVariant(null);
    setStartAt(Date.now());
    if (!cur) return setQ(null);
    if (cur.mode === 'variant') {
      api.post(`/api/review/variant/${cur.questionId}`).then(
        (v) => { setVariant(v); setQ(v); },
        () => setQ(cur) // lỗi AI thì quay về câu gốc
      );
    } else {
      setQ(cur);
    }
  }, [cur?.questionId]);

  async function choose(i) {
    if (result) return;
    const timeMs = Date.now() - startAt;
    if (variant) {
      const ok = i === variant.correctIndex;
      await api.post('/api/review/answer', { questionId: cur.questionId, variantCorrect: ok, timeMs });
      setResult({ isCorrect: ok, correctIndex: variant.correctIndex, explanation: variant.explanation });
    } else {
      const r = await api.post('/api/review/answer', { questionId: cur.questionId, selectedIndex: i, timeMs });
      setResult(r);
    }
  }

  if (!items.length) return <p>Hôm nay chưa có gì cần ôn 🎉</p>;
  if (!cur) return <p>Bạn đã ôn xong phiên này!</p>;
  if (!q) return <p>Đang tải câu hỏi...</p>;

  const label = { retry: 'Làm lại câu sai', reinforce: 'Củng cố', variant: 'Câu biến thể' }[cur.mode];

  return (
    <div>
      <small>{idx + 1}/{items.length} · {label}</small>
      <h4>{q.text}</h4>
      {q.options.map((o, i) => (
        <button
          key={i}
          onClick={() => choose(i)}
          disabled={!!result}
          style={{
            display: 'block', margin: '6px 0',
            background: result && i === result.correctIndex ? '#c8f7c5' : undefined,
          }}
        >
          {o}
        </button>
      ))}
      {result && (
        <>
          <p>{result.isCorrect ? '✅ Chính xác!' : '❌ Chưa đúng.'} {result.explanation}</p>
          <button onClick={() => setIdx((n) => n + 1)}>Câu tiếp</button>
        </>
      )}
    </div>
  );
}