// Orchestrator: câu hỏi -> chống injection -> (viết lại nếu nối tiếp) -> retrieve -> ngưỡng -> generate -> trích dẫn
import { env } from '../../config/env.js';
import { detectPromptInjection, INJECTION_MESSAGE } from '../safety/promptInjection.js';
import { checkTextSafety } from '../safety/contentSafety.js';
import { applyCitations } from './citation.js';
import {
  hasEnoughEvidence,
  isRefusalAnswer,
  NO_DOC_MESSAGE,
  selectEvidence,
} from './confidence.js';
import { generateAnswer } from './generator.js';
import { buildAnswerPrompt } from './promptBuilder.js';
import { rewriteQuestion } from './queryRewriter.js';
import { relatedTopicsFrom } from './relatedTopics.js';
import { retrieve } from './retriever.js';

const refusal = (reason, answer, topScore, relatedTopics = []) => ({
  answer,
  citations: [],
  inferred: false,
  refused: true,
  reason,
  topScore,
  searchQuery: null,
  relatedTopics,
});

/**
 * @param {{question:string, classId:string, studentId?:string|null, topicId?:string|null,
 *          history?:{question:string, answer:string}[]}} input
 */
export async function answerQuestion(
  { question, classId, studentId = null, topicId = null, history = [], documentId },
  deps = {},
) {
  if (detectPromptInjection(question).flagged) {
    return refusal('injection', INJECTION_MESSAGE, null);
  }
  const safety = checkTextSafety(question);
  if (!safety.safe) return refusal('unsafe', safety.message, null);

  const retrieveFn = deps.retrieve ?? retrieve;
  const generate = deps.generate ?? generateAnswer;
  const rewrite = deps.rewrite ?? rewriteQuestion;

  // Câu hỏi nối tiếp -> câu độc lập. Kết quả viết lại cũng phải qua kiểm tra như câu gốc.
  let standalone = await rewrite(question, history, deps);
  if (
    standalone !== question &&
    (detectPromptInjection(standalone).flagged || !checkTextSafety(standalone).safe)
  ) {
    standalone = question;
  }

  const hits = await retrieveFn({ question: standalone, classId, studentId, topicId, documentId }, deps);
  const topScore = hits.length > 0 ? Math.round(hits[0].score * 10000) / 10000 : 0;
  const related = relatedTopicsFrom(hits, 3);

  if (!hasEnoughEvidence(topScore, deps.threshold)) {
    return refusal('no_evidence', NO_DOC_MESSAGE, topScore, related);
  }

    const evidence = documentId ? hits : selectEvidence(hits, deps.threshold, {
    relax: env.EVIDENCE_RELAX,
    margin: env.EVIDENCE_MARGIN,
    max: env.MAX_EVIDENCE,
  });
  const raw = await generate(buildAnswerPrompt(standalone, evidence));

  if (isRefusalAnswer(raw)) {
    return refusal('model_refused', NO_DOC_MESSAGE, topScore, related);
  }

  const { answer, citations, inferred } = applyCitations(raw, evidence);
  return {
    answer,
    citations,
    inferred,
    refused: false,
    reason: null,
    topScore,
    searchQuery: standalone !== question ? standalone : null,
    relatedTopics: related,
  };
}