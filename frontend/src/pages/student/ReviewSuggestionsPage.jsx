import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getReviewDue } from '../../api/learning.js';
import { getPractice, listPractice } from '../../api/practice.js';
import { getRecommendations } from '../../api/recommendations.js';
import { errorMessage } from '../../api/client.js';
import ClassPicker from '../../components/common/ClassPicker.jsx';
import formatMath from '../../utils/formatMath.js';

export default function ReviewSuggestionsPage() {
  const [classId, setClassId] = useState(null);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!classId) return undefined;
    let cancelled = false;
    setData(null);
    setError('');

    Promise.all([
      getRecommendations(classId).then((r) => r.recommendations ?? []),
      getReviewDue(classId),
      listPractice(classId)
        .then(({ practiceQuizzes }) =>
          Promise.all(
            practiceQuizzes.filter((q) => q.submittedAt && q.score < 10).slice(0, 5).map((q) => getPractice(q.id)),
          ),
        )
        .then((all) => all.flatMap((d) => d.questions.filter((q) => !q.isCorrect))),
    ])
      .then(([recs, due, wrong]) => !cancelled && setData({ recs, due, wrong }))
      .catch((e) => !cancelled && setError(errorMessage(e)));

    return () => { cancelled = true; };
  }, [classId]);

  return (
    <>
      <h2>Gợi ý ôn tập</h2>
      <ClassPicker value={classId} onChange={setClassId} />
      {error && <p className="error">{error}</p>}
      {classId && !data && !error && <p>Đang tải...</p>}

      {data && (
        <>
          {data.due.length > 0 && (
            <div className="card" style={{ borderLeft: '4px solid #e8890c' }}>
              <h3>Đến hạn ôn lại</h3>
              {data.due.map((d) => (
                <p key={d.topicId}>
                  <strong>{d.name}</strong> <small>(đã sai {d.wrongCount} câu)</small>{' '}
                  <Link to={`/student/practice?topicId=${d.topicId}`}>Ôn ngay →</Link>
                </p>
              ))}
            </div>
          )}

          <h3>Chủ đề cần củng cố</h3>
          {data.recs.length === 0 && (
            <div className="card">
              Chưa có chủ đề nào yếu. Làm thêm vài quiz luyện tập (mỗi chủ đề từ 3 câu trở lên) để có gợi ý nhé.
            </div>
          )}
          {data.recs.map((r) => (
            <div className="card" key={r.topicId ?? r.topic}>
              <h3>
                {r.topic}{' '}
                <small style={{ color: '#dc2626' }}>
                  · đúng {Math.round(r.accuracy * 100)}% ({r.correct}/{r.total} câu)
                </small>
              </h3>

              {r.reviewFirst.length > 0 && (
                <p>
                  <strong>Thứ tự nên ôn:</strong>{' '}
                  {[...r.reviewFirst.map((p) => p.topic), r.topic].join(' → ')}
                </p>
              )}

              {r.materials.length > 0 && <small><em>Đọc lại trong tài liệu:</em></small>}
              {r.materials.map((m) => (
                <blockquote key={m.chunkId}>
                  <small>
                    {m.topic} · {m.fileName}
                    {m.pageNumber ? ` · trang ${m.pageNumber}` : ''}
                    {' · '}
                    <Link to={`/student/materials?doc=${m.documentId}&chunk=${m.chunkId}`}>Mở đoạn này →</Link>
                  </small>
                  <p>{formatMath(m.excerpt)}</p>
                </blockquote>
              ))}

              {r.topicId && (
                <Link className="btn" to={`/student/practice?topicId=${r.topicId}`}>
                  Luyện quiz bài này
                </Link>
              )}
            </div>
          ))}

          <h3>Câu sai gần đây</h3>
          {data.wrong.length === 0 && <div className="card">Chưa có câu sai nào cần ôn.</div>}
          {data.wrong.map((q) => (
            <div className="card" key={q.id}>
              <h3>{formatMath(q.text)}</h3>
              <p>Đáp án đúng: <strong>{formatMath(q.options[q.correctIndex])}</strong></p>
              {q.explanation && <p>{formatMath(q.explanation)}</p>}
            </div>
          ))}
        </>
      )}
    </>
  );
}