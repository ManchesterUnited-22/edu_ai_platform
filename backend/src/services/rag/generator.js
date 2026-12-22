// Gọi Gemini sinh câu trả lời từ prompt đã dựng
import { env } from '../../config/env.js';
import { generateText } from '../generation/geminiClient.js';

/** @param {{system:string, user:string}} prompt */
export function generateAnswer(prompt) {
  // temperature thấp: ưu tiên bám sát tài liệu hơn là "sáng tạo".
  // Học sinh đang chờ nên: tắt thinking, thử lại ít, quá hạn thì sang model dự phòng.
  return generateText({
    system: prompt.system,
    prompt: prompt.user,
    temperature: 0.2,
    maxOutputTokens: 1024 + env.QA_THINKING_BUDGET,
    thinkingBudget: env.QA_THINKING_BUDGET,
    retries: 2,
    timeoutMs: env.INTERACTIVE_TIMEOUT_MS,
  });
}