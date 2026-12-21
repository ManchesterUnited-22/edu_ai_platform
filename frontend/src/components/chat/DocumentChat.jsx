import { useState } from 'react';
import client, { errorMessage } from '../../api/client.js';
import ChatBox from './ChatBox.jsx';

export default function DocumentChat({ classId, documentId }) {
  const [items, setItems] = useState([]);
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const send = async (text) => {
    const q = text.trim();
    if (q.length < 2 || !classId || busy) return;
    setBusy(true);
    setError('');
    try {
      const { data } = await client.post(`/classes/${classId}/qa`, { question: q, documentId });
      setItems((l) => [...l, {
        ...data, key: data.qaLogId, question: q, reason: data.refusalReason,
        citations: data.citations ?? [], relatedTopics: [],
      }]);
      setQuestion('');
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="card">
      <h3>Hỏi về tài liệu này</h3>
      <div className="row">
        {['Giải thích nội dung chính', 'Các khái niệm quan trọng là gì?'].map((s) => (
          <button key={s} type="button" className="btn btn-light" disabled={busy} onClick={() => send(s)}>{s}</button>
        ))}
      </div>
      <ChatBox items={items} busy={busy} />
      <form className="row" onSubmit={(e) => { e.preventDefault(); send(question); }}>
        <input value={question} maxLength={1000} placeholder="Nhập câu hỏi..."
          onChange={(e) => setQuestion(e.target.value)} />
        <button className="btn" disabled={busy || !question.trim()}>Hỏi</button>
      </form>
      {error && <p className="error">{error}</p>}
    </div>
  );
}