// Bộ máy sinh câu hỏi, xác thực, tạo đề, tạo đề tương đương và chấm điểm
import type { Question, ExamItem, PublicQuestion, PointsConfig, Response, AttemptResult, QuestionResult, Level } from "../types";
import { TEMPLATES, TEMPLATE_MAP, Retry, type Gen, type Template, type TopicKey } from "./templates";
import { makeRng, decText } from "./util";

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

/** Tách các đoạn công thức trong văn bản ($...$ và $$...$$) */
export function mathSegments(text: string): { math: boolean; display: boolean; s: string }[] {
  const out: { math: boolean; display: boolean; s: string }[] = [];
  const re = /\$\$([\s\S]+?)\$\$|\$([^$]+?)\$/g;
  let last = 0;
  let mt: RegExpExecArray | null;
  while ((mt = re.exec(text))) {
    if (mt.index > last) out.push({ math: false, display: false, s: text.slice(last, mt.index) });
    if (mt[1] !== undefined) out.push({ math: true, display: true, s: mt[1] });
    else out.push({ math: true, display: false, s: mt[2] });
    last = re.lastIndex;
  }
  if (last < text.length) out.push({ math: false, display: false, s: text.slice(last) });
  return out;
}

/**
 * Kiểm tra cú pháp LaTeX nhẹ (không cần KaTeX) — chạy được cả trên Apps Script.
 * Kiểm tra: số dấu $ chẵn, ngoặc nhọn cân bằng, \left/\right và \begin/\end khớp nhau.
 * (Trình duyệt và lệnh npm run verify kiểm tra thêm bằng KaTeX thật.)
 */
export function latexSyntaxErrors(text: string): string[] {
  const errs: string[] = [];
  const dollars = (text.replace(/\\\$/g, "").match(/\$/g) || []).length;
  if (dollars % 2) errs.push("Số dấu $ không cân bằng");
  for (const seg of mathSegments(text)) {
    if (!seg.math) continue;
    const t = seg.s.replace(/\\[{}]/g, "");
    let depth = 0;
    for (const ch of t) {
      if (ch === "{") depth++;
      else if (ch === "}") depth--;
      if (depth < 0) break;
    }
    if (depth !== 0) errs.push(`Ngoặc nhọn không cân bằng trong "${seg.s.slice(0, 50)}"`);
    const lefts = (t.match(/\\left(?![a-z])/g) || []).length,
      rights = (t.match(/\\right(?![a-z])/g) || []).length;
    if (lefts !== rights) errs.push(`\\left/\\right không khớp trong "${seg.s.slice(0, 50)}"`);
    const begins = (t.match(/\\begin\{(\w+\*?)\}/g) || []).map((x) => x.slice(7, -1)),
      ends = (t.match(/\\end\{(\w+\*?)\}/g) || []).map((x) => x.slice(5, -1));
    if ([...begins].sort().join() !== [...ends].sort().join()) errs.push(`\\begin/\\end không khớp trong "${seg.s.slice(0, 50)}"`);
  }
  return errs;
}

/** Xác thực cấu trúc + tính hợp lệ của một câu hỏi (dùng cho cả câu sinh tự động và câu giáo viên nhập) */
export function validateQuestion(
  q: Pick<Question, "type" | "stem" | "options" | "answer" | "statements" | "tfAnswers" | "saAnswer" | "saDecimals" | "solution" | "table">,
  latexCheck: (t: string) => string[] = latexSyntaxErrors,
): string[] {
  const errs: string[] = [];
  const texts: string[] = [q.stem, q.solution];
  if (!q.stem?.trim()) errs.push("Thiếu đề bài");
  if (!q.solution?.trim()) errs.push("Thiếu lời giải");
  if (q.type === "mcq") {
    if (!q.options || q.options.length !== 4) errs.push("Câu trắc nghiệm cần đúng 4 phương án");
    else {
      if (q.options.some((o) => !o.trim())) errs.push("Có phương án rỗng");
      const norm = q.options.map((o) => o.replace(/\s+/g, ""));
      if (new Set(norm).size !== 4) errs.push("Các phương án bị trùng nhau");
      texts.push(...q.options);
    }
    if (q.answer === undefined || q.answer < 0 || q.answer > 3) errs.push("Chưa chọn đáp án đúng");
  } else if (q.type === "tf") {
    if (!q.statements || q.statements.length !== 4) errs.push("Câu đúng/sai cần đúng 4 mệnh đề");
    else {
      if (q.statements.some((o) => !o.trim())) errs.push("Có mệnh đề rỗng");
      texts.push(...q.statements);
    }
    if (!q.tfAnswers || q.tfAnswers.length !== 4 || q.tfAnswers.some((x) => typeof x !== "boolean")) errs.push("Thiếu đáp án đúng/sai cho từng mệnh đề");
  } else if (q.type === "sa") {
    if (typeof q.saAnswer !== "number" || !isFinite(q.saAnswer)) errs.push("Đáp số trả lời ngắn không hợp lệ");
    else {
      const s = decText(q.saAnswer, q.saDecimals ?? 2);
      if (s.length > 4) errs.push(`Đáp số "${s}" vượt quá 4 ký tự của phiếu trả lời ngắn`);
    }
  } else errs.push("Loại câu hỏi không hợp lệ");
  if (q.table) for (const row of [q.table.head, ...q.table.rows]) texts.push(...row);
  for (const t of texts) {
    if (/NaN|Infinity|undefined|\[object/.test(t)) errs.push("Nội dung chứa giá trị lỗi (NaN/undefined)");
    errs.push(...latexCheck(t));
  }
  return Array.from(new Set(errs));
}

/** Sinh câu hỏi từ mẫu + seed (tất định). Thử lại với dãy ngẫu nhiên kế tiếp nếu số liệu không đạt điều kiện. */
export function generate(tplId: string, seed: number): Question {
  const tpl = TEMPLATE_MAP[tplId];
  if (!tpl) throw new Error(`Không tìm thấy mẫu ${tplId}`);
  let lastErr = "";
  for (let attempt = 0; attempt < 80; attempt++) {
    const rng = makeRng((Math.imul(seed, 2654435761) ^ hashStr(tplId)) + attempt * 7919);
    let g: Gen;
    try {
      g = tpl.gen(rng);
    } catch (e) {
      if (e instanceof Retry) continue;
      throw e;
    }
    const errs = validateQuestion({ ...g, solution: g.solution });
    if (errs.length) {
      lastErr = errs.join("; ");
      continue;
    }
    if (g.check && !g.check()) {
      lastErr = "Kiểm chứng độc lập thất bại";
      continue;
    }
    const { check: _c, ...rest } = g;
    void _c;
    return { ...rest, topic: tpl.topic, level: tpl.level, source: `tpl:${tplId}:${seed}`, verified: true };
  }
  throw new Error(`Mẫu ${tplId} (seed ${seed}) không sinh được câu hợp lệ: ${lastErr}`);
}

export function templatesBy(filter: { topic?: string; level?: Level; type?: string }): Template[] {
  return TEMPLATES.filter((t) => (!filter.topic || t.topic === filter.topic) && (!filter.level || t.level === filter.level) && (!filter.type || t.type === filter.type));
}

/** Cấu trúc mặc định (theo định dạng đề minh hoạ 2025: 12 TN + 4 Đ/S + 6 trả lời ngắn). Giáo viên có thể thay đổi. */
const MCQ_PLAN: [TopicKey, number][] = [
  ["dao-ham", 3],
  ["tich-phan", 2],
  ["oxyz", 2],
  ["thong-ke", 1],
  ["xac-suat", 1],
  ["mu-log", 1],
  ["hhkg", 1],
  ["lg-day-so", 1],
];
const TF_PLAN: TopicKey[][] = [["dao-ham"], ["tich-phan"], ["oxyz"], ["thong-ke", "xac-suat"]];
const SA_PLAN: TopicKey[][] = [["dao-ham"], ["tich-phan"], ["oxyz"], ["xac-suat"], ["hhkg"], ["mu-log", "lg-day-so", "thong-ke"]];

/** Sinh danh sách câu (mẫu + seed) cho một đề theo cấu trúc chuẩn */
export function standardExamItems(examSeed: number): ExamItem[] {
  const r = makeRng(examSeed * 977 + 13);
  const items: ExamItem[] = [];
  let k = 0;
  const seedFor = () => examSeed * 1000 + ++k;
  for (const [topic, n] of MCQ_PLAN) {
    const pool = r.shuffle(templatesBy({ topic, type: "mcq" }));
    for (let i = 0; i < n; i++) items.push({ kind: "tpl", tpl: pool[i % pool.length].id, seed: seedFor() });
  }
  for (const topics of TF_PLAN) {
    const pool = r.shuffle(TEMPLATES.filter((t) => t.type === "tf" && topics.includes(t.topic)));
    items.push({ kind: "tpl", tpl: pool[0].id, seed: seedFor() });
  }
  for (const topics of SA_PLAN) {
    const pool = r.shuffle(TEMPLATES.filter((t) => t.type === "sa" && topics.includes(t.topic)));
    items.push({ kind: "tpl", tpl: pool[0].id, seed: seedFor() });
  }
  return items;
}

/** Đề tương đương: giữ nguyên mẫu (dạng toán, mức độ, mục tiêu), đổi seed => đổi số liệu */
export function variantItems(items: ExamItem[], salt: number): ExamItem[] {
  return items.map((it, i) => (it.kind === "tpl" ? { kind: "tpl", tpl: it.tpl, seed: (it.seed * 31 + salt * 7 + i * 101) % 2147483647 } : it));
}

export function toPublic(q: Question): PublicQuestion {
  const { answer: _a, tfAnswers: _t, saAnswer: _s, solution: _so, solutionFigure: _sf, ...rest } = q;
  void _a;
  void _t;
  void _s;
  void _so;
  void _sf;
  return rest;
}

export function parseSA(s: string | undefined): number | null {
  if (s === undefined) return null;
  const t = s.trim().replace(",", ".");
  if (!/^-?\d+(\.\d+)?$|^-?\.\d+$/.test(t)) return null;
  return Number(t);
}

export function emptyResponse(q: Question): Response {
  if (q.type === "mcq") return { mcq: null };
  if (q.type === "tf") return { tf: [null, null, null, null] };
  return { sa: "" };
}

export function maxPoints(q: Question, p: PointsConfig): number {
  return q.type === "mcq" ? p.mcq : q.type === "tf" ? p.tf[4] : p.sa;
}

export function gradeQuestion(q: Question, res: Response | undefined, p: PointsConfig): QuestionResult {
  const max = maxPoints(q, p);
  if (q.type === "mcq") {
    const answered = res?.mcq !== null && res?.mcq !== undefined;
    const ok = answered && res!.mcq === q.answer;
    return { correct: ok, partial: ok ? 1 : 0, score: ok ? max : 0, max, answered };
  }
  if (q.type === "tf") {
    const arr = res?.tf || [];
    const answered = arr.some((x) => x !== null && x !== undefined);
    const n = (q.tfAnswers || []).filter((v, i) => arr[i] === v).length;
    return { correct: n === 4, partial: n, score: p.tf[n] ?? 0, max, answered };
  }
  const v = parseSA(res?.sa);
  const answered = !!res?.sa?.trim();
  const ok = v !== null && Math.abs(v - (q.saAnswer as number)) < 1e-9;
  return { correct: ok, partial: ok ? 1 : 0, score: ok ? max : 0, max, answered };
}

export function gradeAttempt(questions: Question[], responses: Response[], p: PointsConfig, startedAt: string, endAt: Date): AttemptResult {
  const perQuestion = questions.map((q, i) => gradeQuestion(q, responses[i], p));
  const score = round2(perQuestion.reduce((a, r) => a + r.score, 0));
  const max = round2(perQuestion.reduce((a, r) => a + r.max, 0));
  const correctCount = perQuestion.filter((r) => r.correct).length;
  const blankCount = perQuestion.filter((r) => !r.answered).length;
  return {
    score,
    max,
    score10: max ? round2((score / max) * 10) : 0,
    correctCount,
    wrongCount: questions.length - correctCount - blankCount,
    blankCount,
    durationSec: Math.max(0, Math.round((endAt.getTime() - new Date(startedAt).getTime()) / 1000)),
    perQuestion,
  };
}

function round2(x: number) {
  return Math.round(x * 100) / 100;
}

export { TEMPLATES, TEMPLATE_MAP };
