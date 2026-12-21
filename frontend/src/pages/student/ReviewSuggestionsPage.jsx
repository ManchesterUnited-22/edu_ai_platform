import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getReviewDue } from '../../api/learning.js';
import { getRecommendations } from '../../api/recommendations.js';
import { errorMessage } from '../../api/client.js';
import ClassPicker from '../../components/common/ClassPicker.jsx';
import formatMath from '../../utils/formatMath.js';

const practiceLink = (topicId) => (topicId ? `/student/practice?topicId=${topicId}` : '/student/practice');

function Mistake({ q }) {
  return (
    <details style={{ padding: '8px 0' }}>
      <summary>{formatMath(q.text)}</summary>
      <p>Em chọn: {q.chosen ? formatMath(q.chosen) : 'chưa trả lời'}</p>
      <p>Đáp án đúng: <strong>{formatMath(q.answer)}</strong></p>
      {q.explanation && <p>{formatMath(q.explanation)}</p>}
    </details>
  );
}

export default function ReviewSuggestionsPage() {
  const [classId, setClassId] = useState(null);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!classId) return undefined;
    let stale = false;
    setData(null);
    setError('');
    Promise.all([getRecommendations(classId), getReviewDue(classId)])
      .then(([r, due]) => !stale && setData({ recs: r.recommendations ?? [], mistakes: r.mistakes ?? [], due }))
      .catch((e) => !stale && setError(errorMessage(e)));
    return () => { stale = true; };
  }, [classId]);

  const weakNames = new Set(data?.recs.map((r) => r.topic));
  const others = data?.mistakes.filter((q) => !weakNames.has(q.topic)) ?? [];

  return (
    <>
      <h2>Gợi ý ôn tập</h2>
      <ClassPicker value={classId} onChange={setClassId} />
      {error && <p className="error">{error}</p>}
      {classId && !data && !error && <p>Đang tải...</p>}

      {data && (
        <>
          <div className="stat-grid">
            <div className="card"><span className="muted">Phần cần củng cố</span><strong>{data.recs.length}</strong></div>
            <div className="card"><span className="muted">Câu sai gần đây</span><strong>{data.mistakes.length}</strong></div>
            <div className="card"><span className="muted">Bài đến hạn ôn</span><strong>{data.due.length}</strong></div>
          </div>

          {data.due.length > 0 && (
            <div className="card">
              <h3>Đến hạn ôn lại</h3>
              {data.due.map((d) => (
                <p key={d.topicId}>
                  <strong>{d.name}</strong> <Link to={practiceLink(d.topicId)}>Ôn ngay</Link>
                </p>
              ))}
            </div>
          )}

          {data.recs.length === 0 && data.mistakes.length === 0 && (
            <div className="card">
              Chưa có gì cần ôn. Hãy làm thêm quiz để có gợi ý.{' '}
              <Link to="/student/practice">Làm quiz</Link>
            </div>
          )}

          {data.recs.map((r) => (
            <div className="card" key={r.topic}>
              <h3>{r.topic === 'Khác' ? 'Câu hỏi tổng hợp' : r.topic}</h3>
              <p>Đúng {r.correct}/{r.total} câu ({Math.round(r.accuracy * 100)}%)</p>
              <div className="home-bar is-weak"><span style={{ width: `${r.accuracy * 100}%` }} /></div>
              {r.reviewFirst.length > 0 && (
                <p>Thứ tự nên ôn: {[...r.reviewFirst.map((p) => p.topic), r.topic].join(' → ')}</p>
              )}

              {r.materials.length > 0 && <h4>Đọc lại trong tài liệu</h4>}
              {r.materials.map((m) => (
                <blockquote key={m.chunkId}>
                  <small>
                    {m.fileName}{m.pageNumber ? `, trang ${m.pageNumber}` : ''}{' · '}
                    <Link to={`/student/materials?doc=${m.documentId}&chunk=${m.chunkId}`}>Mở đoạn này</Link>
                  </small>
                  <p>{formatMath(m.excerpt)}</p>
                </blockquote>
              ))}

              {data.mistakes.some((q) => q.topic === r.topic) && <h4>Câu đã sai</h4>}
              {data.mistakes.filter((q) => q.topic === r.topic).map((q) => <Mistake key={q.id} q={q} />)}
              <Link className="btn" to={practiceLink(r.topicId)}>Làm quiz ôn</Link>
            </div>
          ))}

          {others.length > 0 && (
            <div className="card">
              <h3>Câu sai khác nên xem lại</h3>
              {others.map((q) => <Mistake key={q.id} q={q} />)}
            </div>
          )}
        </>
      )}
    </>
  );
}