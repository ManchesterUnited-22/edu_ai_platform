import { Link } from 'react-router-dom';
import CitationCard from './CitationCard.jsx';
import ReportWrongAnswerButton from './ReportWrongAnswerButton.jsx';
import formatMath from '../../utils/formatMath.js';

function RelatedTopics({ topics }) {
  if (!topics?.length) return null;
  return (
    <div className="related-topics" style={{ marginTop: 8 }}>
      <small><em>Gợi ý bài liên quan:</em></small>
      <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>
        {topics.map((t) => (
          <li key={t.id}>
            <Link to={`/student/practice?topicId=${t.id}`}>{t.name}</Link>
            {' · '}
            <Link to="/student/learning">Lộ trình</Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** items: [{ key, question, answer, citations, refused, qaLogId, relatedTopics? }] */
export default function ChatBox({ items, busy }) {
  return (
    <div className="chat">
      {items.map((it) => (
        <div key={it.key}>
          <div className="bubble student">
            <small>Em</small>
            <p>{it.question}</p>
          </div>
          <div className={`bubble tutor${it.refused ? ' refused' : ''}`}>
            <small>🤖 Trợ lý</small>
            <p>{formatMath(it.answer)}</p>
            {!it.refused && it.citations?.map((c) => (
              <CitationCard key={c.chunkId ?? c.index} citation={c} />
            ))}
            {it.refused && <RelatedTopics topics={it.relatedTopics} />}
            {it.qaLogId && !it.refused && <ReportWrongAnswerButton qaLogId={it.qaLogId} />}
          </div>
        </div>
      ))}
      {busy && (
        <div className="bubble tutor typing" aria-live="polite" aria-label="Đang tìm trong tài liệu">
          <span /><span /><span />
        </div>
      )}
    </div>
  );
}