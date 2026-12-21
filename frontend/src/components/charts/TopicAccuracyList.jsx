import { Link } from 'react-router-dom';

/** topics: progress.topics, đã sắp từ yếu nhất. Dạng danh sách để tên bài dài vẫn đọc được. */
export default function TopicAccuracyList({ topics }) {
  return (
    <ul className="topic-list">
      {topics.map((t) => {
        const percent = Math.round(t.accuracy * 100);
        return (
          <li key={t.topic}>
            <div className="row">
              <span className="topic-name">{t.topic === 'Khác' ? 'Câu hỏi tổng hợp' : t.topic}</span>
              {t.weak && <span className="home-chip">Cần ôn</span>}
              <small>đúng {t.correct}/{t.total} câu ({percent}%)</small>
              {t.topicId && <Link to={`/student/practice?topicId=${t.topicId}`}>Làm quiz</Link>}
            </div>
            <div className={t.weak ? 'home-bar is-weak' : 'home-bar'} aria-hidden="true">
              <span style={{ width: `${percent}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}