// Dữ liệu demo để chụp báo cáo. Chạy (trong thư mục backend): npm run seed
// Đăng nhập: demo@edu.vn / Demo@12345
import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import prisma from '../src/config/db.js';
import { nextLessonProgress, nextMastery, tallyByTopic } from '../src/services/progress/masteryService.js';
import { gradeAnswers } from '../src/services/quiz/scoring.js';

const EMAIL = 'demo@edu.vn';
const PASSWORD = 'Demo@12345';
const DAY = 86_400_000;

// PRNG cố định -> chạy lần nào cũng ra cùng một bộ số liệu
function rng(seed) {
  let a = seed;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ───────── Cây Chương → Bài, nội dung tài liệu, câu hỏi ─────────
const CURRICULUM = [
  { chapter: 'Chương 1. Mệnh đề và tập hợp', lessons: [
    { name: 'Mệnh đề', p: 0.95,
      chunks: [
        'Mệnh đề là một câu khẳng định đúng hoặc sai. Một mệnh đề không thể vừa đúng vừa sai. Mệnh đề chứa biến là câu khẳng định chứa biến mà với mỗi giá trị của biến ta được một mệnh đề.',
        'Phủ định của mệnh đề P kí hiệu là ¬P: nếu P đúng thì ¬P sai, nếu P sai thì ¬P đúng. Mệnh đề kéo theo P ⇒ Q chỉ sai khi P đúng và Q sai. Phủ định của mệnh đề "với mọi x, P(x)" là "tồn tại x sao cho không P(x)".',
      ],
      qs: [
        ['Câu nào sau đây là mệnh đề?', ['Hôm nay trời đẹp quá!', '2 + 3 = 5', 'x + 1 > 2', 'Bạn có khỏe không?'], 1, 'Chỉ "2 + 3 = 5" là câu khẳng định có tính đúng sai rõ ràng.'],
        ['Phủ định của mệnh đề "Mọi số tự nhiên đều là số nguyên" là', ['Mọi số tự nhiên đều không là số nguyên', 'Tồn tại số tự nhiên không là số nguyên', 'Tồn tại số nguyên không là số tự nhiên', 'Mọi số nguyên đều là số tự nhiên'], 1, 'Phủ định của "với mọi" là "tồn tại ... không ...".'],
        ['Mệnh đề P ⇒ Q sai khi nào?', ['P đúng, Q sai', 'P sai, Q đúng', 'P sai, Q sai', 'P đúng, Q đúng'], 0, 'Mệnh đề kéo theo chỉ sai khi P đúng mà Q sai.'],
      ] },
    { name: 'Tập hợp', p: 0.9,
      chunks: [
        'Tập hợp là khái niệm cơ bản của toán học, thường được kí hiệu bằng chữ in hoa A, B, C. Phần tử a thuộc tập A viết là a ∈ A; không thuộc viết là a ∉ A. Tập hợp không chứa phần tử nào gọi là tập rỗng, kí hiệu ∅.',
        'Nếu mọi phần tử của A đều thuộc B thì A là tập con của B, viết A ⊂ B. Tập hợp có n phần tử thì có 2ⁿ tập con. Hai tập hợp bằng nhau khi A ⊂ B và B ⊂ A.',
      ],
      qs: [
        ['Cho A = {1; 2; 3}. Số tập con của A là', ['3', '6', '8', '9'], 2, 'Tập hợp có 3 phần tử có 2³ = 8 tập con.'],
        ['Tập hợp nào sau đây là tập rỗng?', ['{x ∈ ℝ | x² + 1 = 0}', '{x ∈ ℝ | x² = 0}', '{x ∈ ℕ | x < 1}', '{0}'], 0, 'x² + 1 = 0 vô nghiệm trên ℝ.'],
        ['Kí hiệu nào đúng?', ['2 ∈ ℕ', '2 ⊂ ℕ', '{2} ∈ ℕ', '2 ∉ ℕ'], 0, '2 là một phần tử của ℕ nên dùng ∈.'],
      ] },
    { name: 'Các phép toán trên tập hợp', p: 0.85,
      chunks: [
        'Giao của hai tập hợp A và B là tập hợp các phần tử thuộc cả A và B, kí hiệu A ∩ B. Hợp của A và B là tập hợp các phần tử thuộc A hoặc thuộc B, kí hiệu A ∪ B.',
        'Hiệu của A và B là tập hợp các phần tử thuộc A nhưng không thuộc B, kí hiệu A \\ B. Nếu B ⊂ A thì A \\ B gọi là phần bù của B trong A.',
      ],
      qs: [
        ['Cho A = {1; 2; 3; 4}, B = {3; 4; 5}. Tìm A ∩ B.', ['{3; 4}', '{1; 2}', '{5}', '{1; 2; 3; 4; 5}'], 0, 'Phần tử chung của A và B là 3 và 4.'],
        ['Cho A = {1; 2; 3; 4}, B = {3; 4; 5}. Tìm A ∪ B.', ['{3; 4}', '{1; 2; 3; 4; 5}', '{1; 2; 5}', '{1; 2}'], 1, 'Hợp gồm mọi phần tử thuộc A hoặc B.'],
        ['Cho A = {1; 2; 3; 4}, B = {3; 4; 5}. Tìm A \\ B.', ['{5}', '{3; 4}', '{1; 2}', '{1; 2; 5}'], 2, 'Các phần tử thuộc A nhưng không thuộc B là 1 và 2.'],
      ] },
  ] },
  { chapter: 'Chương 2. Hàm số bậc hai', lessons: [
    { name: 'Hàm số', p: 0.5,
      chunks: [
        'Cho tập D ⊂ ℝ. Hàm số f xác định trên D là quy tắc đặt tương ứng mỗi số x ∈ D với một số y duy nhất. Tập D gọi là tập xác định của hàm số.',
        'Hàm số y = f(x) đồng biến trên (a; b) nếu với mọi x₁ < x₂ thuộc (a; b) thì f(x₁) < f(x₂); nghịch biến nếu f(x₁) > f(x₂). Hàm số y = ax + b với a > 0 đồng biến, với a < 0 nghịch biến trên ℝ.',
      ],
      qs: [
        ['Tập xác định của hàm số y = √(x − 2) là', ['(2; +∞)', '[2; +∞)', '(−∞; 2]', 'ℝ'], 1, 'Cần x − 2 ≥ 0 nên x ≥ 2.'],
        ['Điểm nào thuộc đồ thị hàm số y = 2x − 1?', ['(1; 0)', '(2; 3)', '(0; 1)', '(3; 4)'], 1, 'Với x = 2 thì y = 2·2 − 1 = 3.'],
        ['Hàm số y = −x + 3 trên ℝ là hàm số', ['đồng biến', 'nghịch biến', 'không đơn điệu', 'hằng'], 1, 'Hệ số a = −1 < 0 nên hàm số nghịch biến.'],
      ] },
    { name: 'Hàm số bậc hai', p: 0.8,
      chunks: [
        'Hàm số bậc hai có dạng y = ax² + bx + c với a ≠ 0. Đồ thị là một parabol có đỉnh I(−b/2a; −Δ/4a), trục đối xứng là đường thẳng x = −b/2a.',
        'Nếu a > 0 parabol có bề lõm hướng lên và hàm số đạt giá trị nhỏ nhất tại đỉnh. Nếu a < 0 parabol có bề lõm hướng xuống và hàm số đạt giá trị lớn nhất tại đỉnh.',
      ],
      qs: [
        ['Đỉnh của parabol y = x² − 4x + 3 là', ['I(2; −1)', 'I(−2; 1)', 'I(2; 1)', 'I(4; 3)'], 0, 'x = −b/2a = 2, y = 4 − 8 + 3 = −1.'],
        ['Trục đối xứng của parabol y = 2x² + 4x − 1 là', ['x = 1', 'x = −1', 'x = 2', 'x = −2'], 1, 'x = −b/2a = −4/4 = −1.'],
        ['Parabol y = ax² + bx + c có a < 0 thì', ['bề lõm hướng lên', 'bề lõm hướng xuống', 'luôn cắt trục hoành', 'luôn đi qua gốc tọa độ'], 1, 'Hệ số a < 0 cho bề lõm hướng xuống.'],
      ] },
    { name: 'Dấu của tam thức bậc hai', p: 0.35,
      chunks: [
        'Tam thức bậc hai là biểu thức f(x) = ax² + bx + c với a ≠ 0. Biệt thức Δ = b² − 4ac. Nếu Δ < 0 thì f(x) cùng dấu với a với mọi x.',
        'Nếu Δ > 0, f(x) có hai nghiệm x₁ < x₂: f(x) trái dấu với a trong khoảng (x₁; x₂) và cùng dấu với a ngoài đoạn [x₁; x₂]. Nếu Δ = 0, f(x) cùng dấu với a với mọi x ≠ −b/2a.',
      ],
      qs: [
        ['Tam thức x² − 3x + 2 nhận giá trị âm khi', ['x < 1 hoặc x > 2', '1 < x < 2', 'x < −2', 'x > 2'], 1, 'Hai nghiệm 1 và 2, a > 0 nên f(x) < 0 trong khoảng (1; 2).'],
        ['Tam thức f(x) = ax² + bx + c có a > 0 và Δ < 0 thì', ['f(x) > 0 với mọi x', 'f(x) < 0 với mọi x', 'f(x) đổi dấu', 'f(x) = 0 có hai nghiệm'], 0, 'Δ < 0 thì f(x) cùng dấu với a với mọi x.'],
        ['Tập nghiệm của bất phương trình x² − 4 ≤ 0 là', ['[−2; 2]', '(−2; 2)', '(−∞; −2] ∪ [2; +∞)', '{−2; 2}'], 0, 'Nghiệm −2 và 2, f(x) ≤ 0 trong đoạn [−2; 2].'],
      ] },
  ] },
  { chapter: 'Chương 3. Hệ thức lượng trong tam giác', lessons: [
    { name: 'Giá trị lượng giác của một góc', p: 0.75,
      chunks: [
        'Với góc α (0° ≤ α ≤ 180°), sin α là tung độ và cos α là hoành độ của điểm M trên nửa đường tròn đơn vị. Ta có sin²α + cos²α = 1.',
        'Giá trị lượng giác của một số góc đặc biệt: sin 30° = 1/2, sin 45° = √2/2, sin 60° = √3/2; cos 30° = √3/2, cos 60° = 1/2, cos 120° = −1/2. Hai góc bù nhau có sin bằng nhau và cos đối nhau.',
      ],
      qs: [
        ['sin 30° bằng', ['√3/2', '1/2', '√2/2', '1'], 1, 'sin 30° = 1/2.'],
        ['sin²α + cos²α bằng', ['0', '1', '2', 'sin 2α'], 1, 'Đây là hệ thức cơ bản sin²α + cos²α = 1.'],
        ['cos 120° bằng', ['1/2', '−1/2', '√3/2', '−√3/2'], 1, '120° bù với 60° nên cos 120° = −cos 60° = −1/2.'],
      ] },
    { name: 'Định lí côsin', p: 0.4,
      chunks: [
        'Định lí côsin: trong tam giác ABC với BC = a, CA = b, AB = c, ta có a² = b² + c² − 2bc·cos A; b² = a² + c² − 2ac·cos B; c² = a² + b² − 2ab·cos C.',
        'Hệ quả: cos A = (b² + c² − a²) / (2bc). Khi góc A = 90°, định lí côsin trở thành định lí Pythagore: a² = b² + c².',
      ],
      qs: [
        ['Công thức đúng của định lí côsin là', ['a² = b² + c² − 2bc·cos A', 'a² = b² + c² + 2bc·cos A', 'a² = b² − c² − 2bc·cos A', 'a = b + c − 2bc·cos A'], 0, 'a² = b² + c² − 2bc·cos A.'],
        ['Tam giác ABC có AB = 3, AC = 4, góc A = 90°. Độ dài BC là', ['5', '7', '√7', '1'], 0, 'cos 90° = 0 nên BC² = 9 + 16 = 25.'],
        ['Tam giác đều cạnh 2. Giá trị cos A là', ['1/2', '0', '−1/2', '1'], 0, '4 = 4 + 4 − 8·cos A suy ra cos A = 1/2.'],
      ] },
    { name: 'Định lí sin', p: 0.7,
      chunks: [
        'Định lí sin: trong tam giác ABC bất kì, a / sin A = b / sin B = c / sin C = 2R, với R là bán kính đường tròn ngoại tiếp tam giác.',
        'Định lí sin dùng để tính cạnh hoặc góc khi biết hai góc và một cạnh, hoặc biết hai cạnh và góc đối của một cạnh. Diện tích tam giác: S = (1/2)·bc·sin A.',
      ],
      qs: [
        ['Theo định lí sin, a / sin A bằng', ['R', '2R', 'R/2', '4R'], 1, 'a / sin A = 2R.'],
        ['Tam giác ABC có BC = 6, góc A = 30°. Bán kính đường tròn ngoại tiếp R bằng', ['3', '6', '12', '6√3'], 1, '6 = 2R·sin 30° = R nên R = 6.'],
        ['Tam giác ABC có A = 30°, B = 90°, BC = 5. Độ dài cạnh AC là', ['10', '5', '5√3', '2,5'], 0, 'AC / sin 90° = 5 / sin 30° nên AC = 10.'],
      ] },
  ] },
];
const LESSONS = CURRICULUM.flatMap((c) => c.lessons.map((l) => ({ ...l, chapter: c.chapter })));
// Bài sau cần biết bài trước: [bài, bài tiên quyết]
const PREREQS = [[1, 0], [2, 1], [4, 3], [5, 4], [7, 6], [8, 7]];
// Mỗi quiz: [số ngày trước, các bài]. 5 quiz cuối cố ý dồn vào 3 bài yếu (Hàm số, Dấu tam thức, Định lí côsin)
const PLAN = [
  [27, [0, 1]], [25, [0, 1]], [24, [2, 3]], [22, [1, 2]], [21, [3, 4]], [19, [4, 5]],
  [18, [0, 2]], [16, [3, 4]], [14, [5, 6]], [12, [6, 7]], [9, [4, 6]], [7, [7, 8]],
  [6, [2, 8]], [4, [3, 5]], [3, [5, 7]], [2, [3, 7]], [1, [5, 6]], [0, [3, 7]],
];
const QA = [
  [0, 1, 'Phủ định của mệnh đề "với mọi x" là gì?', 'Phủ định của mệnh đề "với mọi x, P(x)" là **"tồn tại x sao cho không P(x)"** [1].', 26],
  [1, 1, 'Tập hợp có n phần tử thì có bao nhiêu tập con?', 'Tập hợp có n phần tử thì có **2ⁿ** tập con [1].', 24],
  [2, 0, 'Giao và hợp của hai tập hợp khác nhau thế nào?', '- Giao A ∩ B gồm các phần tử thuộc **cả A và B** [1].\n- Hợp A ∪ B gồm các phần tử thuộc **A hoặc B** [1].', 20],
  [4, 0, 'Cách tìm đỉnh của parabol là gì?', 'Parabol y = ax² + bx + c có đỉnh **I(−b/2a; −Δ/4a)** và trục đối xứng là đường thẳng x = −b/2a [1].', 15],
  [5, 0, 'Khi nào tam thức bậc hai luôn cùng dấu với hệ số a?', 'Khi **Δ < 0** thì f(x) cùng dấu với a với mọi x [1]. Vậy nếu a > 0 và Δ < 0 thì f(x) > 0 với mọi x.', 10],
  [7, 0, 'Định lí côsin viết như thế nào?', '- Công thức: **a² = b² + c² − 2bc·cos A** [1].\n- Khi góc A = 90° thì trở thành định lí Pythagore a² = b² + c² [2].', 6],
  [8, 1, 'Công thức tính diện tích tam giác bằng sin là gì?', 'Diện tích tam giác: **S = (1/2)·bc·sin A** [1].', 4],
  [8, 0, 'Còn bán kính đường tròn ngoại tiếp thì sao?', 'Theo định lí sin, a / sin A = b / sin B = c / sin C = **2R**, với R là bán kính đường tròn ngoại tiếp [1].', 3],
  [null, null, 'Thủ đô của nước Pháp là gì?', 'Hiện chưa có tài liệu về nội dung này.', 2, 0.31],
  [null, null, 'Giải giúp mình phương trình vi phân y\' = y', 'Hiện chưa có tài liệu về nội dung này.', 1, 0.42],
];
// Câu trả lời có nhiều nguồn: chỉ số dòng trong QA -> [[bài, chunk], ...] thêm vào sau nguồn chính
const QA_EXTRA = { 5: [[7, 1]] };

// ───────── Tạo quiz đã nộp (mô phỏng làm bài, có xu hướng điểm tăng dần) ─────────
function buildQuizzes(now, lessonIds) {
  const rand = rng(20261222);
  return PLAN.map(([daysAgo, picks], i) => {
    const questions = [];
    const answers = {};
    picks.forEach((li) => {
      LESSONS[li].qs.forEach(([text, options, correctIndex, explanation], j) => {
        const id = `q${i + 1}-${li}-${j}`;
        questions.push({
          id, text, options, correctIndex, explanation,
          topic: LESSONS[li].name, topicId: lessonIds[li],
          difficulty: ['easy', 'medium', 'medium'][j],
          source: null,
        });
        // 3 bài yếu: giữ xác suất thấp để chắc chắn bị gắn cờ "yếu"
        const progress = 0.8 + 0.2 * (i / (PLAN.length - 1));
        const p = LESSONS[li].p < 0.6 ? LESSONS[li].p : Math.min(0.97, LESSONS[li].p * progress);
        answers[id] = rand() < p ? correctIndex : (correctIndex + 1 + Math.floor(rand() * 3)) % options.length;
      });
    });
    const graded = gradeAnswers(questions, answers);
    const submittedAt = new Date(now.getTime() - daysAgo * DAY - (PLAN.length - i) * 30_000);
    return {
      id: randomUUID(), picks, questions, answers, graded, submittedAt,
      createdAt: new Date(submittedAt.getTime() - 6 * 60_000),
      topic: picks.map((li) => LESSONS[li].name).join(', '),
      score: graded.score,
    };
  });
}

// ───────── Ghi vào DB ─────────
const now = new Date();
const passwordHash = await bcrypt.hash(PASSWORD, 10);

// Xóa bản demo cũ (QaLog/PracticeQuiz không cascade nên xóa tay trước)
const old = await prisma.user.findUnique({ where: { email: EMAIL } });
if (old) {
  await prisma.qaLog.deleteMany({ where: { studentId: old.id } });
  await prisma.practiceQuiz.deleteMany({ where: { studentId: old.id } });
  await prisma.user.delete({ where: { id: old.id } }); // cascade: môn, bài, tài liệu, tiến độ
}

const user = await prisma.user.create({
  data: { email: EMAIL, passwordHash, fullName: 'Nguyễn Minh Anh', createdAt: new Date(now.getTime() - 40 * DAY) },
});
// requireClassMember lọc theo ownerId nên môn phải thuộc user; gradeLevel để null để khỏi vướng unique [gradeLevel, subject]
const cls = await prisma.class.create({
  data: { name: 'Toán 10', subject: 'Toán 10', ownerId: user.id, createdAt: new Date(now.getTime() - 40 * DAY) },
});

const lessonIds = [];
let position = 0;
for (const c of CURRICULUM) {
  const chapter = await prisma.topic.create({ data: { classId: cls.id, name: c.chapter, position: position++ } });
  for (const l of c.lessons) {
    const t = await prisma.topic.create({
      data: { classId: cls.id, name: l.name, parentId: chapter.id, position: position++ },
    });
    lessonIds.push(t.id);
  }
}
await prisma.topicPrerequisite.createMany({
  data: PREREQS.map(([t, p]) => ({ topicId: lessonIds[t], prerequisiteId: lessonIds[p] })),
});

// Tài liệu chuẩn đã xuất bản + chunk (chưa có vector: chạy `npm run reindex` nếu muốn hỏi đáp thật)
const chunkRefs = []; // [lessonIndex][chunkIndex] -> { id, documentId, fileName, text, page }
for (const [li, l] of LESSONS.entries()) {
  const fileName = `Toán 10 - ${l.name}.pdf`;
  const doc = await prisma.document.create({
    data: {
      classId: cls.id, topicId: lessonIds[li], scope: 'standard', fileName,
      filePath: `demo/${li + 1}.pdf`, mimeType: 'application/pdf',
      processStatus: 'ready', publishStatus: 'published', publishedAt: new Date(now.getTime() - 35 * DAY),
      createdAt: new Date(now.getTime() - 36 * DAY),
    },
  });
  chunkRefs[li] = [];
  for (const [ci, text] of l.chunks.entries()) {
    const id = randomUUID();
    await prisma.chunk.create({ data: { id, documentId: doc.id, chunkIndex: ci, text, pageNumber: ci + 1 } });
    chunkRefs[li][ci] = { id, documentId: doc.id, fileName, text, pageNumber: ci + 1, chunkIndex: ci, topicId: lessonIds[li] };
  }
}

// Quiz + tiến độ + lịch ôn (dùng đúng hàm tính của hệ thống)
const quizzes = buildQuizzes(now, lessonIds);
const masteryOf = new Map();
const progressOf = new Map();
for (const q of quizzes) {
  await prisma.practiceQuiz.create({
    data: {
      id: q.id, studentId: user.id, classId: cls.id, topic: q.topic,
      questions: q.questions, answers: q.answers, score: q.score,
      createdAt: q.createdAt, submittedAt: q.submittedAt,
    },
  });
  for (const [topicId, counts] of tallyByTopic(q.questions, q.graded.details)) {
    masteryOf.set(topicId, nextMastery(masteryOf.get(topicId), counts, q.submittedAt));
    progressOf.set(topicId, nextLessonProgress(progressOf.get(topicId), counts, q.submittedAt));
  }
}
for (const [topicId, m] of masteryOf) {
  await prisma.topicMastery.create({ data: { studentId: user.id, topicId, ...m } });
  await prisma.lessonProgress.create({ data: { studentId: user.id, topicId, ...progressOf.get(topicId) } });
}

// Lịch sử hỏi đáp có trích dẫn
for (const [rowIndex, [li, ci, question, answer, daysAgo, topScore]] of QA.entries()) {
  const refs = li === null
    ? []
    : [chunkRefs[li][ci], ...(QA_EXTRA[rowIndex] ?? []).map(([l2, c2]) => chunkRefs[l2][c2])];
  const citations = refs.map((r, i) => ({
    index: i + 1, chunkId: r.id, documentId: r.documentId, fileName: r.fileName,
    pageNumber: r.pageNumber, chunkIndex: r.chunkIndex, topicId: r.topicId, scope: 'standard',
    excerpt: r.text.length > 240 ? `${r.text.slice(0, 240)}…` : r.text,
    score: Math.round((0.78 + ((i + daysAgo) % 7) * 0.02) * 1000) / 1000,
  }));
  await prisma.qaLog.create({
    data: {
      studentId: user.id, classId: cls.id, question, answer, citations,
      topScore: topScore ?? citations[0].score, refused: li === null,
      createdAt: new Date(now.getTime() - daysAgo * DAY - 3_600_000),
    },
  });
}

const avg = quizzes.reduce((s, q) => s + q.score, 0) / quizzes.length;
console.log(`Xong. ${quizzes.length} quiz (điểm TB ${avg.toFixed(2)}), ${LESSONS.length} bài, ${QA.length} lượt hỏi đáp.`);
console.log(`Đăng nhập: ${EMAIL} / ${PASSWORD}`);
await prisma.$disconnect();