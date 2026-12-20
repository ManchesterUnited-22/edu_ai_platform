import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getMyProgress } from '../../api/progress.js';
import { errorMessage } from '../../api/client.js';
import WeakTopicChart from '../../components/charts/WeakTopicChart.jsx';
import ClassPicker from '../../components/common/ClassPicker.jsx';

const fmt = (n) => (n == null ? '—' : Number(n).toFixed(1));

export default function MyProgressPage() {
  const [classId, setClassId] = useState(null);
  const [p, setP] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!classId) return;
    setP(null);
    setError('');
    getMyProgress(classId).then(setP).catch((err) => setError(errorMessage(err)));
  }, [classId]);

  return (
    <>
      <Link to="/student">← Quay lại</Link>
      <h2>Tiến độ của em</h2>
      <ClassPicker value={classId} onChange={setClassId} />
      {error && <p className="error">{error}</p>}
      {p && (
        <>
          <div className="card">
            <p>
              Luyện tập: <strong>{p.practice.count}</strong> bài, điểm TB <strong>{fmt(p.practice.average)}</strong>/10
            </p>
            <Link to="/student/learning">Xem lộ trình học →</Link>
          </div>

          {p.practice.recent.length > 0 && (
            <div className="card">
              <h3>Các bài luyện tập gần đây</h3>
              {p.practice.recent.map((r) => (
                <p key={r.id}>
                  {r.topic ?? 'Tổng hợp'} · <strong>{fmt(r.score)}/10</strong>{' '}
                  <small>{new Date(r.submittedAt).toLocaleDateString('vi-VN')}</small>
                </p>
              ))}
            </div>
          )}

          <div className="card">
            <h3>Tỷ lệ đúng theo bài học</h3>
            <small>Đỏ: bài cần ôn (đúng dưới 60%, từ 3 câu trở lên).</small>
            <WeakTopicChart topics={p.topics} />
            {p.weakTopics.length > 0 && <Link to="/student/review">Xem gợi ý ôn tập →</Link>}
          </div>
        </>
      )}
    </>
  );
}