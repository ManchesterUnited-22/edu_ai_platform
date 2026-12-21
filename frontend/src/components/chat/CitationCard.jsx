import { Link } from 'react-router-dom';
import formatMath from '../../utils/formatMath.js';

/** Nút mở đúng đoạn trích dẫn trong tài liệu */
export default function CitationCard({ citation, anchorId }) {
  const params = new URLSearchParams();
  if (citation.documentId) params.set('doc', citation.documentId);
  if (citation.chunkId) params.set('chunk', citation.chunkId);
  if (citation.pageNumber != null) params.set('page', String(citation.pageNumber));

  return (
    <blockquote id ={anchorId}>
      <small>
        [{citation.index}] {citation.fileName}
        {citation.pageNumber ? ` · trang ${citation.pageNumber}` : ''}
        {citation.documentId && (
          <>
            {' · '}
            <Link to={`/student/materials?${params.toString()}`}>Mở đoạn này →</Link>
          </>
        )}
      </small>
      <p>{formatMath(citation.excerpt)}</p>
    </blockquote>
  );
}