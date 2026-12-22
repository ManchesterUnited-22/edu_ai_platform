// Dữ liệu demo cho đồ án. Chạy trong thư mục backend:  npm run seed
// Thêm --no-index để bỏ qua bước tạo vector (khi chưa có GEMINI_API_KEY hoặc Chroma chưa chạy).
// Đăng nhập: demo@edu.vn / Demo@12345
import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import bcrypt from 'bcryptjs';
import prisma from '../src/config/db.js';
import { env } from '../src/config/env.js';
import { nextLessonProgress, nextMastery, tallyByTopic } from '../src/services/progress/masteryService.js';
import { indexDocument, removeDocumentVectors } from '../src/services/publishing/vectorSync.js';
import { gradeAnswers } from '../src/services/quiz/scoring.js';

const EMAIL = 'demo@edu.vn';
const PASSWORD = 'Demo@12345';
const DAY = 86_400_000;
const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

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

// ───────── Tạo file .docx thật (không cần thư viện) để mở được trong trang Tài liệu ─────────
const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

/** Gói các file thành một file zip. entries: [{ name, data: Buffer }] */
function zip(entries) {
  const parts = [];
  const central = [];
  let offset = 0;
  for (const { name, data } of entries) {
    const nameBuf = Buffer.from(name, 'utf8');
    const packed = zlib.deflateRawSync(data);
    const crc = crc32(data);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // tên file UTF-8
    local.writeUInt16LE(8, 8); // deflate
    local.writeUInt16LE(0x21, 12); // ngày 1980-01-01
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(packed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuf.length, 26);

    const head = Buffer.alloc(46);
    head.writeUInt32LE(0x02014b50, 0);
    head.writeUInt16LE(20, 4);
    head.writeUInt16LE(20, 6);
    head.writeUInt16LE(0x0800, 8);
    head.writeUInt16LE(8, 10);
    head.writeUInt16LE(0x21, 14);
    head.writeUInt32LE(crc, 16);
    head.writeUInt32LE(packed.length, 20);
    head.writeUInt32LE(data.length, 24);
    head.writeUInt16LE(nameBuf.length, 28);
    head.writeUInt32LE(offset, 42);

    parts.push(local, nameBuf, packed);
    central.push(head, nameBuf);
    offset += local.length + nameBuf.length + packed.length;
  }
  const centralBuf = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralBuf.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, centralBuf, end]);
}

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const W_NS = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';

/** Tạo nội dung .docx: một tiêu đề + các đoạn văn. */
function buildDocx(title, paragraphs) {
  const body = [
    `<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t xml:space="preserve">${esc(title)}</w:t></w:r></w:p>`,
    ...paragraphs.map((p) => `<w:p><w:r><w:t xml:space="preserve">${esc(p)}</w:t></w:r></w:p>`),
  ].join('');
  const file = (name, xml) => ({ name, data: Buffer.from(`${XML}${xml}`, 'utf8') });
  return zip([
    file('[Content_Types].xml',
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
      + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
      + '<Default Extension="xml" ContentType="application/xml"/>'
      + '<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>'
      + '<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>'
      + '</Types>'),
    file('_rels/.rels',
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
      + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>'
      + '</Relationships>'),
    file('word/_rels/document.xml.rels',
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
      + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>'
      + '</Relationships>'),
    file('word/styles.xml',
      `<w:styles xmlns:w="${W_NS}">`
      + '<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style>'
      + '<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/>'
      + '<w:rPr><w:b/><w:sz w:val="36"/></w:rPr></w:style>'
      + '</w:styles>'),
    file('word/document.xml', `<w:document xmlns:w="${W_NS}"><w:body>${body}</w:body></w:document>`),
  ]);
}

async function writeDocx(storedName, title, paragraphs) {
  await fs.mkdir(env.UPLOAD_DIR, { recursive: true });
  await fs.writeFile(path.join(env.UPLOAD_DIR, storedName), buildDocx(title, paragraphs));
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


// ───────── Các môn khác trên kệ (chỉ có tài liệu + lộ trình, không có quiz) ─────────
// prereqs: [chỉ số bài, chỉ số bài tiên quyết] tính theo thứ tự các bài của môn đó
const EXTRA_SUBJECTS = [
  { tag: 'ly', name: 'Vật lí 10', ageDays: 39, prereqs: [[1, 0], [2, 1], [3, 2]], curriculum: [
    { chapter: 'Chương 1. Động học', lessons: [
      { name: 'Chuyển động thẳng đều', chunks: [
        'Chuyển động thẳng đều là chuyển động có quỹ đạo là đường thẳng và vận tốc không đổi theo thời gian. Tốc độ trung bình bằng quãng đường đi được chia cho thời gian đi hết quãng đường đó: v = s / t.',
        'Phương trình chuyển động thẳng đều của chất điểm xuất phát từ vị trí x₀ là x = x₀ + v·t. Quãng đường đi được là s = v·t, tỉ lệ thuận với thời gian t. Đồ thị tọa độ theo thời gian của chuyển động thẳng đều là một đường thẳng.',
      ] },
      { name: 'Chuyển động thẳng biến đổi đều', chunks: [
        'Chuyển động thẳng biến đổi đều là chuyển động thẳng có độ lớn vận tốc tăng đều hoặc giảm đều theo thời gian. Gia tốc a = (v − v₀) / t là đại lượng đặc trưng cho sự biến thiên nhanh hay chậm của vận tốc, đơn vị là m/s².',
        'Công thức vận tốc: v = v₀ + a·t. Công thức quãng đường: s = v₀·t + (1/2)·a·t². Công thức độc lập với thời gian: v² − v₀² = 2·a·s. Chuyển động nhanh dần đều có a cùng dấu với v, chuyển động chậm dần đều có a ngược dấu với v.',
      ] },
    ] },
    { chapter: 'Chương 2. Động lực học chất điểm', lessons: [
      { name: 'Định luật I và II Newton', chunks: [
        'Định luật I Newton: nếu một vật không chịu tác dụng của lực nào hoặc chịu tác dụng của các lực có hợp lực bằng không thì vật đó giữ nguyên trạng thái đứng yên hoặc chuyển động thẳng đều. Tính chất giữ nguyên trạng thái chuyển động của vật gọi là quán tính.',
        'Định luật II Newton: gia tốc của một vật cùng hướng với lực tác dụng lên vật. Độ lớn gia tốc tỉ lệ thuận với độ lớn của lực và tỉ lệ nghịch với khối lượng của vật: a = F / m, hay F = m·a. Đơn vị của lực là niutơn (N): 1 N = 1 kg·m/s².',
      ] },
      { name: 'Định luật III Newton', chunks: [
        'Định luật III Newton: khi vật A tác dụng lên vật B một lực thì vật B cũng tác dụng lại vật A một lực. Hai lực này có cùng độ lớn, cùng phương và ngược chiều.',
        'Lực và phản lực xuất hiện đồng thời, là hai lực cùng loại và đặt vào hai vật khác nhau nên không triệt tiêu nhau. Ví dụ: người đẩy tường một lực thì tường cũng đẩy lại người một lực có độ lớn bằng nhau.',
      ] },
    ] },
  ] },
  { tag: 'hoa', name: 'Hóa học 10', ageDays: 40, prereqs: [[1, 0], [2, 0], [3, 2]], curriculum: [
    { chapter: 'Chương 1. Cấu tạo nguyên tử', lessons: [
      { name: 'Thành phần của nguyên tử', chunks: [
        'Nguyên tử gồm hạt nhân ở tâm và lớp vỏ là các electron chuyển động xung quanh hạt nhân. Hạt nhân tạo bởi proton mang điện tích dương và neutron không mang điện. Electron mang điện tích âm.',
        'Trong nguyên tử, số proton bằng số electron nên nguyên tử trung hòa về điện. Số proton trong hạt nhân gọi là số hiệu nguyên tử Z. Số khối A bằng tổng số proton và số neutron: A = Z + N.',
      ] },
      { name: 'Đồng vị', chunks: [
        'Các đồng vị của cùng một nguyên tố hóa học là những nguyên tử có cùng số proton nhưng khác nhau về số neutron, do đó có số khối khác nhau. Ví dụ: hiđro có ba đồng vị là ¹H, ²H và ³H.',
        'Nguyên tử khối trung bình của một nguyên tố được tính từ nguyên tử khối và phần trăm số nguyên tử của các đồng vị. Ví dụ clo có hai đồng vị bền là ³⁵Cl (khoảng 75,77%) và ³⁷Cl (khoảng 24,23%) nên nguyên tử khối trung bình khoảng 35,5.',
      ] },
    ] },
    { chapter: 'Chương 2. Bảng tuần hoàn các nguyên tố', lessons: [
      { name: 'Cấu tạo bảng tuần hoàn', chunks: [
        'Bảng tuần hoàn các nguyên tố hóa học sắp xếp các nguyên tố theo chiều tăng dần của điện tích hạt nhân. Các nguyên tố có cùng số lớp electron được xếp vào cùng một hàng gọi là chu kì.',
        'Các nguyên tố có cấu hình electron lớp ngoài cùng tương tự nhau được xếp vào cùng một cột gọi là nhóm. Bảng tuần hoàn hiện nay có 7 chu kì và 18 cột, gồm 8 nhóm A và 8 nhóm B.',
      ] },
      { name: 'Xu hướng biến đổi tính chất', chunks: [
        'Trong một chu kì, theo chiều tăng của điện tích hạt nhân, bán kính nguyên tử nói chung giảm dần, độ âm điện tăng dần, tính kim loại giảm dần và tính phi kim tăng dần.',
        'Trong một nhóm A, theo chiều tăng của điện tích hạt nhân, bán kính nguyên tử tăng dần, độ âm điện giảm dần, tính kim loại tăng dần và tính phi kim giảm dần.',
      ] },
    ] },
  ] },
];

// Tài liệu cá nhân do học sinh tự tải lên (thuộc môn Toán 10)
const PERSONAL_DOC = {
  fileName: 'Ghi chú ôn tập Toán 10.docx',
  title: 'Ghi chú ôn tập Toán 10',
  chunks: [
    'Ghi chú của em: đỉnh parabol là I(−b/2a; −Δ/4a). Biệt thức Δ = b² − 4ac. Nếu Δ < 0 thì tam thức cùng dấu với a với mọi x. Nhớ sắp xếp nghiệm x₁ < x₂ trước khi xét dấu.',
    'Công thức lượng giác cần thuộc: sin²α + cos²α = 1; sin 30° = 1/2; cos 60° = 1/2. Định lí côsin: a² = b² + c² − 2bc·cos A. Định lí sin: a / sin A = 2R.',
  ],
};
// ───────── Ghi vào DB ─────────
const now = new Date();
const passwordHash = await bcrypt.hash(PASSWORD, 10);

/** Tạo một môn (kệ) cùng cây Chương → Bài và mỗi bài một tài liệu (sách) có file .docx thật. */
async function createSubject(userId, { name, ageDays, prereqs, curriculum }, tag) {
  const createdAt = new Date(now.getTime() - ageDays * DAY);
  // requireClassMember lọc theo ownerId nên môn phải thuộc user; gradeLevel để null để khỏi vướng unique [gradeLevel, subject]
  const cls = await prisma.class.create({ data: { name, subject: name, ownerId: userId, createdAt } });

  const lessons = curriculum.flatMap((c) => c.lessons);
  const lessonIds = [];
  let position = 0;
  for (const c of curriculum) {
    const chapter = await prisma.topic.create({ data: { classId: cls.id, name: c.chapter, position: position++ } });
    for (const l of c.lessons) {
      const t = await prisma.topic.create({
        data: { classId: cls.id, name: l.name, parentId: chapter.id, position: position++ },
      });
      lessonIds.push(t.id);
    }
  }
  if (prereqs.length > 0) {
    await prisma.topicPrerequisite.createMany({
      data: prereqs.map(([t, p]) => ({ topicId: lessonIds[t], prerequisiteId: lessonIds[p] })),
    });
  }

  // Tài liệu chuẩn đã xuất bản. Bài đầu tiên có createdAt mới nhất nên đứng đầu kệ sách.
  const chunkRefs = []; // [bài][đoạn] -> thông tin để gắn trích dẫn
  const docIds = [];
  for (const [li, l] of lessons.entries()) {
    const fileName = `${name} - ${l.name}.docx`;
    const storedName = `demo-${tag}-${li + 1}.docx`;
    await writeDocx(storedName, l.name, l.chunks);
    const doc = await prisma.document.create({
      data: {
        classId: cls.id, topicId: lessonIds[li], scope: 'standard', fileName,
        filePath: storedName, mimeType: DOCX_MIME,
        processStatus: 'ready', publishStatus: 'published',
        publishedAt: new Date(createdAt.getTime() + 2 * DAY),
        createdAt: new Date(createdAt.getTime() + DAY - li * 60_000),
      },
    });
    docIds.push(doc.id);
    chunkRefs[li] = [];
    for (const [ci, text] of l.chunks.entries()) {
      const id = randomUUID();
      await prisma.chunk.create({ data: { id, documentId: doc.id, chunkIndex: ci, text, pageNumber: null } });
      chunkRefs[li][ci] = { id, documentId: doc.id, fileName, text, pageNumber: null, chunkIndex: ci, topicId: lessonIds[li] };
    }
  }
  return { cls, lessonIds, chunkRefs, docIds };
}

// Xóa bản demo cũ (QaLog/PracticeQuiz không cascade nên xóa tay trước)
const old = await prisma.user.findUnique({ where: { email: EMAIL } });
if (old) {
  const oldDocs = await prisma.document.findMany({
    where: { class: { ownerId: old.id } },
    select: { id: true, filePath: true },
  });
  for (const d of oldDocs) {
    await removeDocumentVectors(d.id).catch(() => {}); // Chroma chưa chạy thì bỏ qua
    if (d.filePath.startsWith('demo-')) await fs.unlink(path.join(env.UPLOAD_DIR, d.filePath)).catch(() => {});
  }
  await prisma.qaLog.deleteMany({ where: { studentId: old.id } });
  await prisma.practiceQuiz.deleteMany({ where: { studentId: old.id } });
  await prisma.user.delete({ where: { id: old.id } }); // cascade: môn, bài, tài liệu, tiến độ
}

const user = await prisma.user.create({
  data: { email: EMAIL, passwordHash, fullName: 'Nguyễn Minh Anh', createdAt: new Date(now.getTime() - 40 * DAY) },
});

const math = await createSubject(
  user.id,
  { name: 'Toán 10', ageDays: 38, prereqs: PREREQS, curriculum: CURRICULUM },
  'toan',
);
const allDocIds = [...math.docIds];
for (const subject of EXTRA_SUBJECTS) {
  const created = await createSubject(user.id, subject, subject.tag);
  allDocIds.push(...created.docIds);
}

// Tài liệu cá nhân của học sinh (hiện ở đầu kệ Toán 10, có nút xóa)
const personalStored = 'demo-personal-1.docx';
await writeDocx(personalStored, PERSONAL_DOC.title, PERSONAL_DOC.chunks);
const personal = await prisma.document.create({
  data: {
    classId: math.cls.id, scope: 'personal', uploaderId: user.id,
    fileName: PERSONAL_DOC.fileName, filePath: personalStored, mimeType: DOCX_MIME,
    processStatus: 'ready', createdAt: new Date(now.getTime() - 3 * DAY),
  },
});
await prisma.chunk.createMany({
  data: PERSONAL_DOC.chunks.map((text, ci) => ({ documentId: personal.id, chunkIndex: ci, text, pageNumber: null })),
});
allDocIds.push(personal.id);

// Quiz + tiến độ + lịch ôn của môn Toán (dùng đúng hàm tính của hệ thống)
const quizzes = buildQuizzes(now, math.lessonIds);
const masteryOf = new Map();
const progressOf = new Map();
for (const q of quizzes) {
  await prisma.practiceQuiz.create({
    data: {
      id: q.id, studentId: user.id, classId: math.cls.id, topic: q.topic,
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

// Lịch sử hỏi đáp có trích dẫn (hiện chỉ dùng làm ngữ cảnh cho câu hỏi nối tiếp, giao diện không còn trang riêng)
for (const [rowIndex, [li, ci, question, answer, daysAgo, topScore]] of QA.entries()) {
  const refs = li === null
    ? []
    : [math.chunkRefs[li][ci], ...(QA_EXTRA[rowIndex] ?? []).map(([l2, c2]) => math.chunkRefs[l2][c2])];
  const citations = refs.map((r, i) => ({
    index: i + 1, chunkId: r.id, documentId: r.documentId, fileName: r.fileName,
    pageNumber: r.pageNumber, chunkIndex: r.chunkIndex, topicId: r.topicId, scope: 'standard',
    excerpt: r.text.length > 240 ? `${r.text.slice(0, 240)}…` : r.text,
    score: Math.round((0.78 + ((i + daysAgo) % 7) * 0.02) * 1000) / 1000,
  }));
  await prisma.qaLog.create({
    data: {
      studentId: user.id, classId: math.cls.id, question, answer, citations,
      topScore: topScore ?? citations[0].score, refused: li === null,
      createdAt: new Date(now.getTime() - daysAgo * DAY - 3_600_000),
    },
  });
}

const avg = quizzes.reduce((s, q) => s + q.score, 0) / quizzes.length;
console.log(`Xong. ${1 + EXTRA_SUBJECTS.length} môn, ${allDocIds.length} tài liệu, ${quizzes.length} quiz Toán (điểm TB ${avg.toFixed(2)}), ${QA.length} lượt hỏi đáp.`);

// Tạo vector để Hỏi đáp trong tài liệu và Socratic tìm được nội dung
if (process.argv.includes('--no-index')) {
  console.log('Bỏ qua tạo vector (--no-index). Khi sẵn sàng hãy chạy: npm run reindex');
} else {
  try {
    for (const docId of allDocIds) {
      await indexDocument(docId);
      await prisma.$executeRaw`UPDATE "Chunk" SET "embeddingId" = "id" WHERE "documentId" = ${docId}`;
    }
    console.log(`Đã tạo vector cho ${allDocIds.length} tài liệu.`);
  } catch (error) {
    console.warn(`Chưa tạo được vector: ${error.message}`);
    console.warn('Dữ liệu vẫn dùng được. Cần GEMINI_API_KEY và Chroma đang chạy, rồi chạy: npm run reindex');
  }
}
console.log(`Môn Toán 10 có id: ${math.cls.id} (dùng cho: npm run eval -- --class <id>)`);
console.log(`Đăng nhập: ${EMAIL} / ${PASSWORD}`);
await prisma.$disconnect();