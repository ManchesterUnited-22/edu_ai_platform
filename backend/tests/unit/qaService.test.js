import { jest } from '@jest/globals';
import {
  askQuestion,
} from '../../src/services/rag/qaService.js';

const generateOk = async () => 'Quang hợp tạo chất hữu cơ [1].';
const hit = { id: 'k1', documentId: 'd1', fileName: 'a.pdf', pageNumber: 2, text: 'Quang hợp...', score: 0.9 };

describe('askQuestion', () => {
  test('lưu nhật ký kèm trích dẫn và điểm', async () => {
    const prisma = { qaLog: { create: jest.fn(async () => ({ id: 'log1' })) } };
    const res = await askQuestion(
      { studentId: 's1', classId: 'c1', question: 'Quang hợp là gì?' },
      { prisma, retrieve: async () => [hit], generate: generateOk },
    );
    expect(res).toMatchObject({ qaLogId: 'log1', refused: false, topScore: 0.9 });
    expect(res.citations[0]).toMatchObject({ fileName: 'a.pdf', pageNumber: 2 });
    expect(prisma.qaLog.create.mock.calls[0][0].data).toMatchObject({
      studentId: 's1',
      classId: 'c1',
      refused: false,
    });
  });

  test('câu hỏi ngoài tài liệu -> từ chối, vẫn ghi nhật ký, không gọi mô hình', async () => {
    const prisma = { qaLog: { create: jest.fn(async () => ({ id: 'log2' })) } };
    const generate = jest.fn();
    const res = await askQuestion(
      { studentId: 's1', classId: 'c1', question: 'Thủ đô nước Pháp?' },
      { prisma, retrieve: async () => [{ ...hit, score: 0.2 }], generate },
    );
    expect(res).toMatchObject({ refused: true, refusalReason: 'no_evidence', answer: 'Hiện chưa có tài liệu về nội dung này.' });
    expect(generate).not.toHaveBeenCalled();
    expect(prisma.qaLog.create.mock.calls[0][0].data.refused).toBe(true);
  });

  test('mô hình lỗi thì không ghi nhật ký giả', async () => {
    const prisma = { qaLog: { create: jest.fn() } };
    await expect(
      askQuestion(
        { studentId: 's1', classId: 'c1', question: 'Quang hợp là gì?' },
        { prisma, retrieve: async () => [hit], generate: async () => { throw new Error('Gemini sập'); } },
      ),
    ).rejects.toThrow('Gemini sập');
    expect(prisma.qaLog.create).not.toHaveBeenCalled();
  });
});

