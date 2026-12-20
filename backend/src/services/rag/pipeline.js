// Orchestrator: câu hỏi -> chống injection -> retrieve -> ngưỡng tin cậy -> generate -> trích dẫn
import { detectPromptInjection, INJECTION_MESSAGE } from '../safety/promptInjection.js';
import { applyCitations } from './citation.js';
import {
  hasEnoughEvidence,
  isRefusalAnswer,
  NO_DOC_MESSAGE,
  selectEvidence,
} from './confidence.js';
import { generateAnswer } from './generator.js';
import { buildAnswerPrompt } from './promptBuilder.js';
import { retrieve } from './retriever.js';
import { checkTextSafety } from '../safety/contentSafety.js';
import { relatedTopicsFrom } from './relatedTopics.js';

const refusal = (reason, answer, topScore, relatedTopics = []) => ({
  answer,
  citations: [],
  refused: true,
  reason,
  topScore,
  relatedTopics,
});

/**
 * @param {{question:string, classId:string, studentId?:string|null}} input
 */
export async function answerQuestion({ question, classId, studentId = null }, deps = {}) {
  if (detectPromptInjection(question).flagged) {
    return refusal('injection', INJECTION_MESSAGE, null);
  }
  const safety = checkTextSafety(question);
  if (!safety.safe) return refusal('unsafe', safety.message, null);

  const retrieveFn = deps.retrieve ?? retrieve;
  const generate = deps.generate ?? generateAnswer;

  const hits = await retrieveFn({ question, classId, studentId }, deps);
  const topScore = hits.length > 0 ? Math.round(hits[0].score * 10000) / 10000 : 0;
  const related = relatedTopicsFrom(hits, 3);

  if (!hasEnoughEvidence(topScore, deps.threshold)) {
    return refusal('no_evidence', NO_DOC_MESSAGE, topScore, related);
  }

  const evidence = selectEvidence(hits, deps.threshold);
  const raw = await generate(buildAnswerPrompt(question, evidence));

  if (isRefusalAnswer(raw)) {
    return refusal('model_refused', NO_DOC_MESSAGE, topScore, related);
  }

  const { answer, citations } = applyCitations(raw, evidence);
  return {
    answer,
    citations,
    refused: false,
    reason: null,
    topScore,
    relatedTopics: related,
  };
}