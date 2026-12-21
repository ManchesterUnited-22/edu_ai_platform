import { z } from 'zod';

export const createPracticeSchema = z.object({
  count: z.number().int().min(3).max(10).default(5),
  topicId: z.string().uuid().optional(), // bài học (hoặc chương) muốn luyện
});

export const submitPracticeSchema = z.object({
  answers: z.record(z.string().uuid(), z.number().int().min(0).max(3)),
});