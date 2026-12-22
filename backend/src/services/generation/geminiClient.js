// Gọi Gemini sinh nội dung (REST), có retry, timeout và model dự phòng
import { env } from '../../config/env.js';
import { AppError } from '../../utils/AppError.js';
import logger from '../../utils/logger.js';

const BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';
const MAX_RETRIES = 4; // số lần thử với model chính
const FALLBACK_RETRIES = 2; // số lần thử với model dự phòng
const BASE_DELAY_MS = 1000;
const TIMEOUT_MS = 60_000;

const defaultSleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
// 1s, 2s, 4s... cộng thêm ngẫu nhiên 0-500ms để các request không dồn cùng lúc
const backoff = (attempt) => BASE_DELAY_MS * 2 ** attempt + Math.floor(Math.random() * 500);

/**
 * Gọi một model, thử lại khi lỗi tạm thời (429, 5xx, timeout, mất mạng).
 * Trả về { data } nếu thành công, hoặc { error, retryable } nếu thất bại.
 */
async function callModel(model, body, retries, sleep, timeoutMs = TIMEOUT_MS) {
  let lastError = 'unknown';
  for (let attempt = 0; attempt < retries; attempt += 1) {
    const isLast = attempt === retries - 1;
    let res;
    try {
      res = await fetch(`${BASE_URL}/models/${model}:generateContent`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (error) {
      // timeout / mất mạng -> thử lại
      lastError = error.message;
      if (!isLast) await sleep(backoff(attempt));
      continue;
    }

    if (res.ok) return { data: await res.json() };

    lastError = `${res.status} ${(await res.text()).slice(0, 300)}`;
    if (res.status !== 429 && res.status < 500) {
      return { error: lastError, retryable: false }; // lỗi phía mình, thử lại cũng vô ích
    }
    if (!isLast) await sleep(backoff(attempt));
  }
  return { error: lastError, retryable: true };
}

/** Gửi yêu cầu generateContent. Model chính quá tải thì chuyển sang model dự phòng. */
async function requestGemini(body, deps = {}, { retries, timeoutMs } = {}) {
  if (!env.GEMINI_API_KEY) {
    throw new AppError('Thiếu GEMINI_API_KEY trong .env', 500, 'GEMINI_NOT_CONFIGURED');
  }
  const sleep = deps.sleep ?? defaultSleep;

  const models = [{ name: env.GEMINI_MODEL, retries: retries ?? MAX_RETRIES }];
  const fallback = env.GEMINI_FALLBACK_MODEL;
  if (fallback && fallback !== env.GEMINI_MODEL) {
    models.push({ name: fallback, retries: Math.min(retries ?? FALLBACK_RETRIES, FALLBACK_RETRIES) });
  }

  let lastError;
  for (const { name, retries: attempts } of models) {
    const result = await callModel(name, body, attempts, sleep, timeoutMs);
    if (result.data) {
      if (name !== env.GEMINI_MODEL) logger.warn({ model: name }, 'Gemini: đã dùng model dự phòng');
      return result.data;
    }
    lastError = `[${name}] ${result.error}`;
    if (!result.retryable) break; // lỗi 4xx: model khác cũng lỗi y hệt
    logger.warn({ model: name, error: result.error }, 'Gemini: model quá tải hoặc lỗi tạm thời');
  }

  throw new AppError(`Gọi Gemini thất bại: ${lastError}`, 502, 'GENERATION_FAILED');
}
function extractText(data) {
  const candidate = data.candidates?.[0];
  const text = (candidate?.content?.parts ?? [])
    .map((part) => part.text ?? '')
    .join('')
    .trim();

  if (!text) {
    const reason = data.promptFeedback?.blockReason ?? candidate?.finishReason ?? 'EMPTY';
    throw new AppError(`Mô hình không trả về nội dung (${reason})`, 422, 'GENERATION_BLOCKED');
  }
  return text;
}

const baseBody = ({ system, prompt, generationConfig }) => {
  const body = {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig,
  };
  if (system) body.systemInstruction = { parts: [{ text: system }] };
  return body;
};

/**
 * Sinh văn bản thuần.
 * @param {{system?:string, prompt:string, temperature?:number, maxOutputTokens?:number}} options
 * @param {{sleep?:Function}} deps chỉ để test
 */
export async function generateText(
  { system, prompt, temperature = 0.2, maxOutputTokens = 2048, thinkingBudget, retries, timeoutMs },
  deps = {},
) {
  const generationConfig = { temperature, maxOutputTokens };
  if (thinkingBudget !== undefined) generationConfig.thinkingConfig = { thinkingBudget };

  const data = await requestGemini(baseBody({ system, prompt, generationConfig }), deps, { retries, timeoutMs });
  return extractText(data);
}

/**
 * Sinh dữ liệu có cấu trúc (structured output): Gemini bị ép trả JSON đúng `schema`.
 * Vẫn phải kiểm tra lại kết quả bằng zod ở phía gọi, không tin tuyệt đối vào mô hình.
 * @returns {Promise<unknown>} đối tượng đã parse
 */
export async function generateJson(
  { system, prompt, schema, temperature = 0.4, maxOutputTokens = 8192 },
  deps = {},
) {
  const data = await requestGemini(
    baseBody({
      system,
      prompt,
      generationConfig: {
        temperature,
        maxOutputTokens,
        responseMimeType: 'application/json',
        responseSchema: schema,
      },
    }),
    deps,
  );

  const text = extractText(data)
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');
  try {
    return JSON.parse(text);
  } catch {
    throw new AppError('Mô hình trả về JSON không hợp lệ', 502, 'GENERATION_INVALID');
  }
}