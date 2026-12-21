import { useEffect, useState } from 'react';
import { getPractice, listPractice } from '../../api/practice.js';
import { errorMessage } from '../../api/client.js';
import ClassPicker from '../../components/common/ClassPicker.jsx';

export default function ReviewSuggestionsPage() {
  const [classId, setClassId] = useState(null);
  const [wrong, setWrong] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!classId) return;
    let cancelled = false;
    setWrong(null);
    setError('');
    listPractice(classId)
      .then(({ practiceQuizzes }) => Promise.all(
        practiceQuizzes.filter((q) => q.submittedAt && q.score < 10).slice(0, 5).map((q) => getPractice(q.id)),
      ))
      .then((all) => !cancelled && setWrong(all.flatMap((d) => d.questions.filter((q) => !q.isCorrect))))
      .catch((e) => !cancelled && setError(errorMessage(e)));
    return () => { cancelled = true; };
  }, [classId]);

  return (
    <>
      <h2>Ôn lại câu sai</h2>
      <ClassPicker value={classId} onChange={setClassId} />
      {error && <p className="error">{error}</p>}
      {wrong?.length === 0 && <div className="card">Chưa có câu sai nào cần ôn.</div>}
      {wrong?.map((q) => (
        <div className="card" key={q.id}>
          <h3>{q.text}</h3>
          <p>Đáp án đúng: <strong>{q.options[q.correctIndex]}</strong></p>
          {q.explanation && <p>{q.explanation}</p>}
        </div>
      ))}
    </>
  );
}