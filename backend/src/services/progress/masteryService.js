// Ghi nhận kết quả luyện tập vào hồ sơ học tập: chủ đề yếu, lịch ôn cách quãng, tiến độ bài học

export const REVIEW_DAYS = [1, 3, 7, 14, 30]; // khoảng cách ôn lại theo từng "hộp" (kiểu Leitner)
export const PASS_PERCENT = 70; // đạt từ 70% thì hoàn thành bài
export const MIN_QUESTIONS_TO_COMPLETE = 3; // cần ít nhất 3 câu của bài đó mới tính hoàn thành
const DAY_MS = 86_400_000;

/** Gom kết quả một lượt làm bài theo bài học: topicId -> { correct, wrong } */
export function tallyByTopic(questions, details) {
  const topicOf = new Map(questions.map((q) => [q.id, q.topicId]));
  const tally = new Map();
  for (const d of details) {
    const topicId = topicOf.get(d.questionId);
    if (!topicId) continue; // quiz cũ không có topicId thì bỏ qua
    const t = tally.get(topicId) ?? { correct: 0, wrong: 0 };
    if (d.isCorrect) t.correct += 1;
    else t.wrong += 1;
    tally.set(topicId, t);
  }
  return tally;
}

/** Có câu sai -> về hộp 0 (ôn lại sau 1 ngày). Đúng hết -> lên 1 hộp, ôn lại muộn hơn. */
/** Đúng hết -> lên 1 hộp. Sai nhiều hơn hoặc bằng đúng -> về hộp 0. Sai ít hơn đúng -> tụt 1 hộp. */
export function nextMastery(existing, { correct, wrong }, now) {
  const prev = existing?.box ?? 0;
  let box;
  if (wrong === 0) box = Math.min(prev + 1, REVIEW_DAYS.length - 1);
  else if (wrong >= correct) box = 0;
  else box = Math.max(prev - 1, 0);

  return {
    correctCount: (existing?.correctCount ?? 0) + correct,
    wrongCount: (existing?.wrongCount ?? 0) + wrong,
    box,
    lastWrongAt: wrong > 0 ? now : (existing?.lastWrongAt ?? null),
    nextReviewAt: new Date(now.getTime() + REVIEW_DAYS[box] * DAY_MS),
  };
}

/** Đã hoàn thành thì giữ nguyên trạng thái hoàn thành, không bị tụt lại. */
export function nextLessonProgress(existing, { correct, wrong }, now) {
  const total = correct + wrong;
  const percent = total ? Math.round((correct / total) * 100) : 0;
  const eligible = total >= MIN_QUESTIONS_TO_COMPLETE;
  const bestScore = Math.max(existing?.bestScore ?? 0, eligible ? percent : 0);
  const completed = existing?.status === 'completed' || (eligible && percent >= PASS_PERCENT);
  return {
    status: completed ? 'completed' : 'in_progress',
    bestScore,
    completedAt: completed ? (existing?.completedAt ?? now) : null,
  };
}

/** Chạy trong transaction `tx` của lúc nộp bài. Trả về kết quả theo từng bài học để hiển thị. */
export async function recordPracticeResult(tx, { studentId, questions, details, now }) {
  const tally = tallyByTopic(questions, details);
  if (tally.size === 0) return [];
  const topicIds = [...tally.keys()];

  const [mastery, progress, topics] = await Promise.all([
    tx.topicMastery.findMany({ where: { studentId, topicId: { in: topicIds } } }),
    tx.lessonProgress.findMany({ where: { studentId, topicId: { in: topicIds } } }),
    tx.topic.findMany({ where: { id: { in: topicIds } }, select: { id: true, name: true } }),
  ]);
  const masteryOf = new Map(mastery.map((m) => [m.topicId, m]));
  const progressOf = new Map(progress.map((p) => [p.topicId, p]));
  const nameOf = new Map(topics.map((t) => [t.id, t.name]));

  const results = [];
  for (const [topicId, counts] of tally) {
    if (!nameOf.has(topicId)) continue; // bài đã bị xóa
    const m = nextMastery(masteryOf.get(topicId), counts, now);
    const p = nextLessonProgress(progressOf.get(topicId), counts, now);
    const key = { studentId_topicId: { studentId, topicId } };

    await tx.topicMastery.upsert({ where: key, update: m, create: { studentId, topicId, ...m } });
    await tx.lessonProgress.upsert({ where: key, update: p, create: { studentId, topicId, ...p } });

    results.push({
      topicId,
      name: nameOf.get(topicId),
      correct: counts.correct,
      total: counts.correct + counts.wrong,
      status: p.status,
      bestScore: p.bestScore,
      nextReviewAt: m.nextReviewAt,
    });
  }
  return results;
}