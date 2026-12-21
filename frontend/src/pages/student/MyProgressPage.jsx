import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getMyProgress } from '../../api/progress.js';
import { errorMessage } from '../../api/client.js';
import ScoreChart from '../../components/charts/ScoreChart.jsx';
import WeakTopicChart from '../../components/charts/WeakTopicChart.jsx';
import ClassPicker from '../../components/common/ClassPicker.jsx';

export default function MyProgressPage() {
  const [classId, setClassId] = useState(null);
  const [p, setP] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!classId) return;
    setP(null);
    setError('');
    getMyProgress(classId).then(setP).catch((e) => setError(errorMessage(e)));
  }, [classId]);

  // ScoreChart đặt tên cột là "<quizTitle> #<attemptNo>"
  const attempts = (p?.practice.recent ?? []).map((r, i) => ({
    quizTitle: r.topic ?? 'Quiz',
    attemptNo: i + 1,
    score: r.score ?? 0,
  }));

  return (
    <>
      <h2>Tiến độ theo môn</h2>
      <ClassPicker value={classId} onChange={setClassId} />
      {error && <p className="error">{error}</p>}
      {classId && !p && !error && <p>Đang tải...</p>}

      {p && (
        <>
          <div className="card">
            <p>
              Đã làm <strong>{p.practice.count}</strong> quiz, điểm trung bình{' '}
              <strong>{p.practice.average ?? '—'}</strong>/10
            </p>
            <Link to="/student/learning">Xem lộ trình học →</Link>
          </div>

          <div className="card">
            <h3>Điểm các lần làm gần đây</h3>
            <ScoreChart attempts={attempts} />
          </div>

          <div className="card">
            <h3>Tỉ lệ đúng theo chủ đề</h3>
            <WeakTopicChart topics={p.topics} />
            <small>Đỏ: chủ đề yếu (đúng dưới 60%, đã làm từ 3 câu trở lên).</small>
          </div>

          {p.weakTopics.length > 0 && (
            <div className="card" style={{ borderLeft: '4px solid #dc2626' }}>
              <h3>Cần ôn thêm</h3>
              {p.weakTopics.map((t) => (
                <p key={t.topic}>
                  <strong>{t.topic}</strong>{' '}
                  <small>(đúng {Math.round(t.accuracy * 100)}%, {t.correct}/{t.total} câu)</small>
                </p>
              ))}
              <Link className="btn" to="/student/review">Xem gợi ý ôn tập →</Link>
            </div>
          )}
        </>
      )}
    </>
  );
}