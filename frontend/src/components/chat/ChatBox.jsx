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

/** Trong một dòng: **đậm**, *nghiêng*, và [n] là nút bấm nhảy tới đúng nguồn. */
function Inline({ text, itemKey }) {
  const tokens = text.split(/(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|\[\d+\])/g);
  return tokens.map((tok, i) => {
    if (!tok) return null;
    const cite = /^\[(\d+)\]$/.exec(tok);
    if (cite) {
      const anchor = `cite-${itemKey}-${cite[1]}`;
      return (
        // eslint-disable-next-line react/no-array-index-key
        <button key={i} type="button" className="cite-ref" onClick={() => jumpTo(anchor)}>
          {tok}
        </button>
      );
    }
    if (/^\*\*[^*]+\*\*$/.test(tok)) {
      // eslint-disable-next-line react/no-array-index-key
      return <strong key={i}><Inline text={tok.slice(2, -2)} itemKey={itemKey} /></strong>;
    }
    if (/^\*[^*\s][^*]*\*$/.test(tok)) {
      // eslint-disable-next-line react/no-array-index-key
      return <em key={i}>{tok.slice(1, -1)}</em>;
    }
    return tok;
  });
}

/** Tách văn bản markdown đơn giản thành các khối: tiêu đề, danh sách, đoạn văn. */
function parseBlocks(text) {
  const blocks = [];
  let list = null;
  for (const raw of String(text ?? '').split('\n')) {
    const line = raw.trim();
    if (!line) {
      list = null;
      continue;
    }
    const heading = /^#{1,6}\s+(.*)$/.exec(line);
    if (heading) {
      list = null;
      blocks.push({ type: 'heading', text: heading[1] });
      continue;
    }
    const item = /^([*\-•]|\d+[.)])\s+(.*)$/.exec(line);
    if (item) {
      const ordered = /^\d/.test(item[1]);
      if (!list || list.ordered !== ordered) {
        list = { type: 'list', ordered, items: [] };
        blocks.push(list);
      }
      list.items.push(item[2]);
      continue;
    }
    list = null;
    blocks.push({ type: 'p', text: line });
  }
  return blocks;
}

/** Câu trả lời: hiển thị markdown cơ bản, [n] là nút bấm nhảy tới đúng nguồn bên dưới. */
export function AnswerText({ text, itemKey }) {
  const blocks = parseBlocks(formatMath(text));
  return (
    <div className="answer">
      {blocks.map((b, i) => {
        /* eslint-disable react/no-array-index-key */
        if (b.type === 'heading') {
          return <h4 key={i}><Inline text={b.text} itemKey={itemKey} /></h4>;
        }
        if (b.type === 'list') {
          const Tag = b.ordered ? 'ol' : 'ul';
          return (
            <Tag key={i}>
              {b.items.map((t, j) => (
                <li key={j}><Inline text={t} itemKey={itemKey} /></li>
              ))}
            </Tag>
          );
        }
        return <p key={i}><Inline text={b.text} itemKey={itemKey} /></p>;
        /* eslint-enable react/no-array-index-key */
      })}
    </div>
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