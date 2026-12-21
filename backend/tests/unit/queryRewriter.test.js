import { jest } from '@jest/globals';
import { rewriteQuestion } from '../../src/services/rag/queryRewriter.js';

const history = [{ question: 'Quang hợp là gì?', answer: 'Là quá trình tạo chất hữu cơ [1].' }];

describe('rewriteQuestion', () => {
  test('không có lịch sử thì không gọi mô hình', async () => {
    const generateText = jest.fn();
    expect(await rewriteQuestion('Nó diễn ra ở đâu?', [], { generateText })).toBe('Nó diễn ra ở đâu?');
    expect(generateText).not.toHaveBeenCalled();
  });

  test('viết lại câu nối tiếp, bỏ ngoặc kép', async () => {
    const generateText = jest.fn(async () => '"Quang hợp diễn ra ở đâu?"');
    expect(await rewriteQuestion('Nó diễn ra ở đâu?', history, { generateText })).toBe('Quang hợp diễn ra ở đâu?');
  });

  test('mô hình lỗi thì dùng câu gốc', async () => {
    const generateText = jest.fn(async () => { throw new Error('sập'); });
    expect(await rewriteQuestion('Nó diễn ra ở đâu?', history, { generateText })).toBe('Nó diễn ra ở đâu?');
  });
});