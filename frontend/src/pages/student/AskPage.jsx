import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { askQuestion, getHistory } from '../../api/qa.js';
import { errorMessage } from '../../api/client.js';
import ChatBox from '../../components/chat/ChatBox.jsx';
import ClassPicker from '../../components/common/ClassPicker.jsx';
import TopicPicker from '../../components/common/TopicPicker.jsx';

const SUGGESTIONS = [
  'Tóm tắt ý chính của bài này',
  'Giải thích khái niệm quan trọng nhất của bài',
  'Cho mình một ví dụ minh họa',
];

export default function AskPage() {
  const [classId, setClassId] = useState(null);
  const [topicId, setTopicId] = useState('');
  const [items, setItems] = useState([]);
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!classId) return;
    setItems([]);
    setError('');
    getHistory(classId)
      .then((logs) =>
        setItems(
          [...logs].reverse().map((l) => ({
            key: l.id,
            qaLogId: l.id,
            question: l.question,
            answer: l.answer,
            citations: l.citations ?? [],
            citationsInferred: false,
            refused: l.refused,
            reason: null,
            relatedTopics: [],
          })),
        ),
      )
      .catch((err) => setError(errorMessage(err)));
  }, [classId]);

  const send = async (e, preset) => {
    e?.preventDefault();
    const q = (preset ?? question).trim();
    if (!q || !classId || busy) return;
    setBusy(true);
    setError('');
    try {
      const r = await askQuestion(classId, q, topicId || undefined);
      setItems((list) => [
        ...list,
        {
          key: r.qaLogId,
          qaLogId: r.qaLogId,
          question: q,
          answer: r.answer,
          citations: r.citations ?? [],
          citationsInferred: Boolean(r.citationsInferred),
          refused: r.refused,
          reason: r.refusalReason ?? null,
          relatedTopics: r.relatedTopics ?? [],
        },
      ]);
      setQuestion('');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Link to="/student">← Quay lại</Link>
      <h2>Hỏi đáp theo tài liệu</h2>
      <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
        <ClassPicker value={classId} onChange={setClassId} />
        <TopicPicker classId={classId} value={topicId} onChange={setTopicId} />
      </div>
      <div className="card">
        {items.length === 0 && !busy && (
          <div style={{ marginBottom: 12 }}>
            <p><em>Hỏi bất kỳ điều gì trong tài liệu của môn. Thử:</em></p>
            <div className="row" style={{ flexWrap: 'wrap', gap: 8 }}>
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  className="btn"
                  disabled={!classId}
                  onClick={() => send(null, s)}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
        <ChatBox items={items} busy={busy} />
        <form className="row" onSubmit={send}>
          <input
            style={{ flex: 1 }}
            placeholder="Hỏi về nội dung tài liệu..."
            value={question}
            maxLength={1000}
            onChange={(e) => setQuestion(e.target.value)}
            required
          />
          <button className="btn" disabled={busy || !classId || !question.trim()}>
            Hỏi
          </button>
        </form>
        {error && <p className="error">{error}</p>}
      </div>
    </>
  );
}