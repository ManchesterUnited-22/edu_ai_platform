// Gia sư Socratic: gợi mở dần, không đưa đáp án cuối, và chỉ dựa trên tài liệu chuẩn của môn học
import fs from 'node:fs';
import { env } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';
import { applyCitations } from '../rag/citation.js';
import { hasEnoughEvidence, selectEvidence } from '../rag/confidence.js';
import { relatedTopicsFrom } from '../rag/relatedTopics.js';
import { retrieve as defaultRetrieve } from '../rag/retriever.js';
import { checkTextSafety } from '../safety/contentSafety.js';
import { detectPromptInjection, INJECTION_MESSAGE } from '../safety/promptInjection.js';
import { guardedReply } from '../safety/socraticGuard.js';
import { generateText } from './geminiClient.js';

const SYSTEM_PROMPT = fs
  .readFileSync(new URL('../../prompts/socratic.txt', import.meta.url), 'utf8')
  .trim();

const OUT_OF_SCOPE =
  'Nội dung này chưa có trong tài liệu của môn học nên mình chưa thể hướng dẫn chính xác. Bạn thử hỏi về các bài dưới đây nhé.';

const LEVELS = {
  1: 'Mức 1: chưa gợi ý cách giải. Hỏi học sinh đề cho gì, yêu cầu gì và em đã thử gì.',
  2: 'Mức 2: gợi ý hướng làm hoặc kiến thức cần dùng, rồi hỏi em áp dụng cho bước đầu tiên.',
  3: 'Mức 3: gợi ý cụ thể cho BƯỚC TIẾP THEO (có thể nhắc công thức), vẫn để em tự tính, không nêu kết quả cuối.',
};

const neutralizeTags = (text) =>
  text.replace(/<\/?\s*(bai_toan|hoi_thoai|tai_lieu)\s*>/gi, '');

export const hintLevelFor = (messages) =>
  Math.min(3, Math.max(1, messages.filter((m) => m.role === 'student').length));

const formatSources = (evidence) =>
  evidence
    .map((e, i) => {
      const where = e.pageNumber ? `${e.fileName}, trang ${e.pageNumber}` : e.fileName;
      return `[${i + 1}] (${neutralizeTags(where)})\n${neutralizeTags(e.text)}`;
    })
    .join('\n\n');

export function buildSocraticPrompt({ problem, messages, evidence = [] }) {
  const level = hintLevelFor(messages);
  const transcript = messages
    .map((m) => `${m.role === 'student' ? 'Học sinh' : 'Gia sư'}: ${neutralizeTags(m.content)}`)
    .join('\n');
  return {
    level,
    system: SYSTEM_PROMPT,
    user: `<tai_lieu>\n${formatSources(evidence)}\n</tai_lieu>\n\n<bai_toan>\n${neutralizeTags(problem)}\n</bai_toan>\n\n<hoi_thoai>\n${transcript || '(chưa có)'}\n</hoi_thoai>\n\n${LEVELS[level]}\nHãy viết lượt phản hồi tiếp theo của gia sư.`,
  };
}

const refused = (reason, reply, extra = {}) => ({
  reply,
  hintLevel: null,
  refused: true,
  reason,
  citations: [],
  relatedTopics: [],
  ...extra,
});

export async function socraticStep({ problem, messages = [], classId, studentId, topicId = null, documentId = null }, deps = {}) {
  const last = messages.at(-1);
  if (last && last.role !== 'student') {
    throw new AppError('Tin nhắn cuối phải là của học sinh', 400, 'VALIDATION_ERROR');
  }
  const allText = [problem, ...messages.map((m) => m.content)];
  if (allText.some((t) => detectPromptInjection(t).flagged)) {
    return refused('injection', INJECTION_MESSAGE);
  }

  // Kiểm tra đề bài và MỌI lời học sinh, vì client gửi lại toàn bộ lịch
  const studentText = [problem, ...messages.filter((m) => m.role === 'student').map((m) => m.content)];
  const unsafe = studentText.map((t) => checkTextSafety(t)).find((s) => !s.safe);
  if (unsafe) return refused('unsafe', unsafe.message);

  // Căn cứ tài liệu: truy xuất theo ĐỀ BÀI (ổn định qua các lượt, không bị lệch bởi câu "em không biết")
  const retrieve = deps.retrieve ?? defaultRetrieve;
  const threshold = deps.threshold ?? env.SOCRATIC_THRESHOLD;
  const hits = await retrieve({ question: problem, classId, studentId, topicId, documentId }, deps);
  const topScore = hits.length > 0 ? Math.round(hits[0].score * 10000) / 10000 : 0;

  if (!hasEnoughEvidence(topScore, threshold)) {
    return refused('no_evidence', OUT_OF_SCOPE, { relatedTopics: relatedTopicsFrom(hits), topScore });
  }
  const evidence = selectEvidence(hits, threshold);

   const generate =
    deps.generate ??
    ((p) =>
      generateText({
        system: p.system,
        prompt: p.user,
        temperature: 0.3,
        maxOutputTokens: 1024 + env.SOCRATIC_THINKING_BUDGET,
        thinkingBudget: env.SOCRATIC_THINKING_BUDGET,
        retries: 2,
        timeoutMs: env.INTERACTIVE_TIMEOUT_MS,
      }));
  const prompt = buildSocraticPrompt({ problem, messages, evidence });
  const { reply, guarded } = await guardedReply(generate, prompt);

  // Chỉ hiện nguồn khi gia sư THỰC SỰ trích dẫn; lượt chỉ đặt câu hỏi thì không cần nguồn
  const { answer, citations, inferred } = applyCitations(reply, evidence);
  return {
    reply: answer,
    hintLevel: prompt.level,
    refused: false,
    reason: guarded ? 'answer_blocked' : null,
    citations: inferred ? [] : citations,
    relatedTopics: relatedTopicsFrom(evidence),
    topScore,
  };
}