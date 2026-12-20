import { z } from 'zod';

const questionText = z.string().trim().min(5).max(500);
const option = z.string().trim().min(1).max(300);
const distinct = (options) => new Set(options.map((o) => o.toLowerCase())).size === options.length;

// Câu hỏi do AI sinh ra: kiểm tra chặt, câu nào sai cấu trúc thì bị loại
export const generatedQuestionSchema = z.object({
  text: questionText,
  options: z.array(option).length(4).refine(distinct, 'Các phương án phải khác nhau'),
  correctIndex: z.number().int().min(0).max(3),
  explanation: z.string().trim().max(800).default(''),
  topic: z.string().trim().max(100).default(''),
  difficulty: z.number().int().min(1).max(3).default(1),
  sourceRef: z.number().int().min(1),
});