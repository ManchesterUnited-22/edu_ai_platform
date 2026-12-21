import { useEffect, useState } from 'react';
import { getMyProgress } from '../../api/progress.js';
import { errorMessage } from '../../api/client.js';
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

  return (
    <>
      <h2>Tiến độ theo môn</h2>
      <ClassPicker value={classId} onChange={setClassId} />
      {error && <p className="error">{error}</p>}
      {p && (
        <div className="card">
          <p>Đã làm <strong>{p.practice.count}</strong> quiz, điểm trung bình <strong>{p.practice.average ?? '—'}</strong>/10</p>
          {p.practice.recent.map((r) => (
            <p key={r.id}>{new Date(r.submittedAt).toLocaleDateString('vi-VN')}: <strong>{Number(r.score).toFixed(1)}/10</strong></p>
          ))}
        </div>
      )}
    </>
  );
}