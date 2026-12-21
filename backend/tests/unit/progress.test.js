import { jest } from '@jest/globals';
import {
  getStudentProgress,
  mergeTopicStats,
  scoreTrend,
  summarizeActivity,
  toTopicList,
} from '../../src/services/progress/progressService.js';

describe('toTopicList / mergeTopicStats', () => {
  test('chủ đề yếu = đúng dưới 60% VÀ đã có ít nhất 3 câu; ít câu thì chưa kết luận', () => {
    const list = toTopicList({
      'Quang hợp': { correct: 2, total: 5 }, // 40%, đủ mẫu -> yếu
      'Hô hấp': { correct: 0, total: 2 }, // 0% nhưng mới 2 câu -> chưa kết luận
      'Di truyền': { correct: 9, total: 10 }, // 90% -> không yếu
    });
    expect(list.map((t) => t.topic)).toEqual(['Hô hấp', 'Quang hợp', 'Di truyền']); // sắp từ yếu nhất
    expect(list.find((t) => t.topic === 'Quang hợp')).toMatchObject({ accuracy: 0.4, weak: true });
    expect(list.find((t) => t.topic === 'Hô hấp').weak).toBe(false);
    expect(list.find((t) => t.topic === 'Di truyền').weak).toBe(false);
  });

  test('đúng đúng 60% thì không bị coi là yếu', () => {
    expect(toTopicList({ A: { correct: 3, total: 5 } })[0].weak).toBe(false);
  });

  test('mergeTopicStats cộng dồn', () => {
    const merged = mergeTopicStats({ A: { correct: 1, total: 2 } }, { A: { correct: 2, total: 3 }, B: { correct: 0, total: 1 } });
    expect(merged).toEqual({ A: { correct: 3, total: 5 }, B: { correct: 0, total: 1 } });
  });
});

describe('getStudentProgress', () => {
  const q = (id) => ({ id, topic: 'A', topicId: 't1', options: ['a', 'b'], correctIndex: 0 });
  const quiz = (i, right) => ({
    id: `p${i}`, topic: 'A', score: right ? 10 : 0,
    submittedAt: new Date(Date.UTC(2026, 11, 1 + i, 5)),
    questions: [q('x'), q('y'), q('z')],
    answers: right ? { x: 0, y: 0, z: 0 } : { x: 1, y: 1, z: 1 },
  });
  const run = (list) =>
    getStudentProgress(
      { studentId: 's1', classId: 'c1' },
      { prisma: { practiceQuiz: { findMany: jest.fn(async () => list) } } },
    );

  test('bài từng sai nhiều nhưng 5 quiz gần nhất đã đúng thì không còn yếu', async () => {
    const list = [...Array(8)].map((_, i) => quiz(i, false)).concat([...Array(5)].map((_, i) => quiz(8 + i, true)));
    const p = await run(list);
    expect(p.topics[0]).toMatchObject({ topic: 'A', topicId: 't1', weak: false });
    expect(p.weakTopics).toEqual([]);
  });

  test('chưa làm quiz nào -> số liệu rỗng', async () => {
    const p = await run([]);
    expect(p.practice).toMatchObject({ count: 0, average: null, trend: null });
    expect(p.activity.streak).toBe(0);
  });
});

describe('scoreTrend / summarizeActivity', () => {
  test('cần đủ 10 quiz mới có xu hướng', () => {
    expect(scoreTrend([1, 2, 3])).toBeNull();
    expect(scoreTrend([5, 5, 5, 5, 5, 7, 7, 7, 7, 7])).toBe(2);
  });

  test('tính ngày theo giờ VN, hôm nay chưa làm thì chuỗi chưa mất', () => {
    const now = new Date('2026-12-21T03:00:00Z');
    const a = summarizeActivity([new Date('2026-12-19T03:00:00Z'), new Date('2026-12-19T18:00:00Z')], now);
    expect(a.streak).toBe(2); // 19/12 và 20/12 (01:00 giờ VN)
    expect(a.days).toHaveLength(28);
    expect(a.days.at(-1)).toEqual({ date: '2026-12-21', count: 0 });
  });
});