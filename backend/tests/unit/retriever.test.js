import { mergeAdjacent } from '../../src/services/rag/retriever.js';

const h = (id, chunkIndex, text, score, documentId = 'd1') => ({ id, documentId, chunkIndex, text, score });

describe('mergeAdjacent', () => {
  test('gộp chunk liền kề, bỏ phần chồng lấn, lấy điểm cao nhất', () => {
    const out = mergeAdjacent([
      h('a', 1, 'Câu một dài đủ. Câu hai là phần chồng lấn của đoạn.', 0.8),
      h('b', 2, 'Câu hai là phần chồng lấn của đoạn. Câu ba mới.', 0.7),
    ]);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({
      id: 'a',
      score: 0.8,
      text: 'Câu một dài đủ. Câu hai là phần chồng lấn của đoạn. Câu ba mới.',
    });
  });

  test('không gộp chunk không liền kề hoặc khác tài liệu', () => {
    const out = mergeAdjacent([h('a', 1, 'A', 0.8), h('c', 5, 'C', 0.6), h('x', 2, 'X', 0.5, 'd2')]);
    expect(out.map((x) => x.id).sort()).toEqual(['a', 'c', 'x']);
  });
});