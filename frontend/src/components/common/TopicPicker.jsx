import { useEffect, useState } from 'react';
import { listTopics } from '../../api/topics.js';

/** Chọn phạm vi hỏi đáp: toàn môn hoặc một bài. value = '' nghĩa là toàn môn. */
export default function TopicPicker({ classId, value, onChange }) {
  const [topics, setTopics] = useState([]);

  useEffect(() => {
    onChange('');
    if (!classId) {
      setTopics([]);
      return undefined;
    }
    let cancelled = false;
    listTopics(classId)
      .then((data) => !cancelled && setTopics(data.topics))
      .catch(() => !cancelled && setTopics([]));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classId]);

  const chapters = topics.filter((t) => !t.parentId);
  const lessonsOf = (id) => topics.filter((t) => t.parentId === id);

  return (
    <label className="class-picker">
      Phạm vi:{' '}
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Toàn bộ môn</option>
        {chapters.map((ch) => {
          const lessons = lessonsOf(ch.id);
          if (lessons.length === 0) return null;
          return (
            <optgroup key={ch.id} label={ch.name}>
              {lessons.map((l) => (
                <option key={l.id} value={l.id}>{l.name}</option>
              ))}
            </optgroup>
          );
        })}
      </select>
    </label>
  );
}