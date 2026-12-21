import { Link } from 'react-router-dom';
import CitationCard from './CitationCard.jsx';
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

const jumpTo = (id) =>
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });

/** Câu trả lời: [n] là nút bấm, nhảy tới đúng nguồn bên dưới. */
function AnswerText({ text, itemKey }) {
  const parts = formatMath(text).split(/(\[\d+\])/g);
  return (
    <p>
      {parts.map((part, i) => {
        const m = /^\[(\d+)\]$/.exec(part);
        if (!m) return part;
        const anchor = `cite-${itemKey}-${m[1]}`;
        return (
          // eslint-disable-next-line react/no-array-index-key
          <button key={i} type="button" className="cite-ref" onClick={() => jumpTo(anchor)}>
            {part}
          </button>
        );
      })}
    </p>
  );
}

// Lý do từ chối -> nhãn; chỉ gợi ý "bài liên quan" khi lý do là thiếu tài liệu
const REFUSAL_LABEL = {
  no_evidence: 'Ngoài tài liệu',
  model_refused: 'Ngoài tài liệu',
  injection: 'Không thể hỗ trợ',
  unsafe: 'Không thể hỗ trợ',
};
const isMissingDoc = (reason) => !reason || reason === 'no_evidence' || reason === 'model_refused';

/** items: [{ key, question, answer, citations, citationsInferred, refused, reason, qaLogId, relatedTopics? }] */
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
            <small>
              🤖 Trợ lý{it.refused && REFUSAL_LABEL[it.reason] ? ` · ${REFUSAL_LABEL[it.reason]}` : ''}
            </small>
            <AnswerText text={it.answer} itemKey={it.key} />
            {!it.refused && it.citations?.length > 0 && it.citationsInferred && (
              <small><em>Nguồn tham khảo (trợ lý không đánh dấu ý nào lấy từ nguồn nào):</em></small>
            )}
            {!it.refused &&
              it.citations?.map((c) => (
                <CitationCard
                  key={c.chunkId ?? c.index}
                  citation={c}
                  anchorId={`cite-${it.key}-${c.index}`}
                />
              ))}
            {it.refused && isMissingDoc(it.reason) && <RelatedTopics topics={it.relatedTopics} />}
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