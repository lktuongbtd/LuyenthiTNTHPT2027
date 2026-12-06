// AI: nhận dạng đề từ PDF/ảnh, sinh câu mới, sinh câu tương tự, giải đối chiếu (xác thực chéo).
// Hỗ trợ Gemini (mặc định) và API tương thích OpenAI. Khoá AI chỉ lưu ở máy chủ (Script Properties).
import { Env, HttpError } from "./env";
import { validateQuestion, generate, templatesBy } from "../lib/math/engine";
import { round } from "../lib/math/util";
import type { AICheck, Level, QType } from "../lib/types";

export const TOPIC_KEYS: Record<string, string> = {
  "dao-ham": "Ứng dụng đạo hàm, khảo sát hàm số",
  "tich-phan": "Nguyên hàm – tích phân và ứng dụng",
  oxyz: "Phương pháp toạ độ trong không gian Oxyz",
  "thong-ke": "Thống kê – mẫu số liệu ghép nhóm",
  "xac-suat": "Xác suất có điều kiện, công thức Bayes",
  "mu-log": "Hàm số mũ và logarit",
  hhkg: "Hình học không gian (góc, khoảng cách, thể tích)",
  "lg-day-so": "Lượng giác, dãy số, cấp số",
};

const DEFAULT_GEMINI_MODELS = ["gemini-3.5-flash", "gemini-3.6-flash", "gemini-2.5-flash"];

export interface AIDraft {
  type: QType;
  stem: string;
  options?: string[];
  answer?: number;
  statements?: string[];
  tfAnswers?: boolean[];
  saAnswer?: number;
  saDecimals?: number;
  solution: string;
  level: Level;
  topic: string;
  figureNote?: string;
  number?: number;
  sourceIndex?: number;
  errors: string[];
  aiCheck?: AICheck;
}

export function aiConfig(env: Env) {
  const provider = env.prop("AI_PROVIDER") === "openai" ? "openai" : "gemini";
  return {
    provider,
    geminiKey: env.prop("GEMINI_API_KEY") || "",
    geminiModel: env.prop("GEMINI_MODEL") || DEFAULT_GEMINI_MODELS[0],
    openaiKey: env.prop("OPENAI_API_KEY") || "",
    openaiModel: env.prop("OPENAI_MODEL") || "",
    openaiBase: (env.prop("OPENAI_BASE_URL") || "https://api.openai.com/v1").replace(/\/+$/, ""),
  };
}

const FORMAT_RULES = `QUY TẮC TRÌNH BÀY (bắt buộc):
- Mọi biểu thức toán viết bằng LaTeX đặt trong $...$ (trong dòng) hoặc $$...$$ (công thức riêng dòng). KHÔNG dùng \\( \\) hay \\[ \\].
- Dùng \\dfrac, \\sqrt, \\overrightarrow, \\vec, \\left( \\right), \\begin{cases}...\\end{cases}, \\displaystyle\\int, \\lim\\limits.
- Số thập phân trong công thức dùng dấu phẩy dạng {,} ví dụ $2{,}5$. Toạ độ điểm viết $A(1;\\,2;\\,3)$.
- Phương án trắc nghiệm KHÔNG ghi chữ "A.", mệnh đề đúng/sai KHÔNG ghi "a)".
- Lời giải trình bày từng bước, giải thích lý do dùng công thức và các bước biến đổi quan trọng; xuống dòng bằng \\n\\n giữa các bước.
- Đáp số câu trả lời ngắn là một số viết được trong tối đa 4 ký tự (kể cả dấu "-" và dấu ","); nếu cần làm tròn phải ghi rõ trong đề.
- Chỉ trả về JSON hợp lệ (nhớ nhân đôi dấu \\ trong chuỗi JSON).`;

const QUESTION_SCHEMA_TEXT = `Mỗi câu hỏi là một đối tượng JSON:
{"number": số thứ tự câu trong đề (nếu có),
 "type": "mcq" (trắc nghiệm 4 phương án) | "tf" (đúng/sai 4 ý) | "sa" (trả lời ngắn),
 "stem": "đề bài",
 "options": ["...","...","...","..."]            // chỉ với mcq
 "answer": "A"|"B"|"C"|"D"|null                    // chỉ với mcq
 "statements": ["...","...","...","..."]         // chỉ với tf
 "tfAnswers": [true,false,true,false] | null        // chỉ với tf
 "saAnswer": số | null, "saDecimals": 0|1|2       // chỉ với sa
 "solution": "lời giải chi tiết hoặc chuỗi rỗng",
 "level": "NB"|"TH"|"VD"|"VDC",
 "topic": một trong ${Object.keys(TOPIC_KEYS).map((k) => `"${k}"`).join(", ")} (gần nhất),
 "hasFigure": true|false, "figureDescription": "mô tả hình vẽ đủ để vẽ lại (nếu có)"}`;

// ---------------------------------------------------------------- gọi AI
interface Part {
  text?: string;
  inline?: { mime: string; data: string };
}

/** Khôi phục lệnh LaTeX bị JSON hiểu nhầm thành ký tự điều khiển (\frac → form-feed + "rac", \theta → tab + "heta"...) */
function repairLatex(v: any): any {
  if (typeof v === "string")
    return v
      .replace(/\u000c/g, "\\f")
      .replace(/\u0008/g, "\\b")
      .replace(/\r(?=[a-zA-Z])/g, "\\r")
      .replace(/\t(?=[a-zA-Z])/g, "\\t")
      .replace(/\n(?=(eq|e\b|abla|ot|otin|u\b|mid|leq|geq|parallel|subseteq|exists)\b)/g, "\\n");
  if (Array.isArray(v)) return v.map(repairLatex);
  if (v && typeof v === "object") {
    const o: any = {};
    for (const k of Object.keys(v)) o[k] = repairLatex(v[k]);
    return o;
  }
  return v;
}

export function parseJsonLoose(text: string): any {
  let t = text.trim();
  const fence = t.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fence) t = fence[1].trim();
  const first = Math.min(...["{", "["].map((c) => (t.indexOf(c) < 0 ? Infinity : t.indexOf(c))));
  if (first > 0 && first < Infinity) t = t.slice(first);
  try {
    return repairLatex(JSON.parse(t));
  } catch {
    // dấu \ đơn trước lệnh LaTeX (\sqrt, \alpha...) làm JSON hỏng: nhân đôi dấu \ đứng một mình trước 2 chữ cái
    const fixed = t.replace(/(^|[^\\])((?:\\\\)*)\\(?=[a-zA-Z]{2})/g, "$1$2\\\\").replace(/(^|[^\\])((?:\\\\)*)\\(?=[{}(),;!|%# ])/g, "$1$2\\\\");
    try {
      return repairLatex(JSON.parse(fixed));
    } catch {
      throw new HttpError(502, "AI trả về dữ liệu không đúng định dạng JSON. Hãy thử lại (có thể giảm số trang/số câu mỗi lần).");
    }
  }
}

function callGemini(env: Env, system: string, parts: Part[], temperature: number): string {
  const cfg = aiConfig(env);
  if (!cfg.geminiKey) throw new HttpError(400, "Chưa cấu hình khoá Gemini API. Vào Quản trị → Cài đặt AI để nhập khoá.");
  const models = [cfg.geminiModel, ...DEFAULT_GEMINI_MODELS.filter((x) => x !== cfg.geminiModel)];
  const body = {
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: "user", parts: parts.map((p) => (p.inline ? { inline_data: { mime_type: p.inline.mime, data: p.inline.data } } : { text: p.text })) }],
    generationConfig: { responseMimeType: "application/json", temperature },
  };
  let lastErr = "";
  for (const model of models) {
    const res = env.postJson(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, body, { "x-goog-api-key": cfg.geminiKey });
    if (res.status === 200) {
      const data = JSON.parse(res.text);
      const cand = data.candidates?.[0];
      const text = (cand?.content?.parts || [])
        .filter((p: { thought?: boolean; text?: string }) => !p.thought && p.text)
        .map((p: { text: string }) => p.text)
        .join("");
      if (!text) throw new HttpError(502, `AI không trả lời (lý do: ${cand?.finishReason || data.promptFeedback?.blockReason || "không rõ"}).`);
      return text;
    }
    let msg = res.text;
    try {
      msg = JSON.parse(res.text).error?.message || msg;
    } catch {}
    lastErr = msg;
    if (res.status === 404) continue; // thử mẫu kế tiếp
    if (res.status === 429) throw new HttpError(429, "Đã hết hạn mức gọi Gemini (quota). Vui lòng thử lại sau ít phút hoặc dùng khoá khác.");
    if (res.status === 400 && /API key/i.test(msg)) throw new HttpError(400, "Khoá Gemini API không hợp lệ.");
    if (res.status === 403) throw new HttpError(403, "Khoá Gemini API không có quyền: " + msg.slice(0, 200));
    throw new HttpError(502, `Gemini báo lỗi (${res.status}): ${msg.slice(0, 300)}`);
  }
  throw new HttpError(502, "Không tìm thấy mẫu Gemini phù hợp. Kiểm tra tên mẫu trong Cài đặt AI. Chi tiết: " + lastErr.slice(0, 200));
}

function callOpenAI(env: Env, system: string, parts: Part[], temperature: number): string {
  const cfg = aiConfig(env);
  if (!cfg.openaiKey || !cfg.openaiModel) throw new HttpError(400, "Chưa cấu hình khoá và tên mẫu OpenAI trong Cài đặt AI.");
  const content = parts.map((p) => {
    if (p.text) return { type: "text", text: p.text };
    if (p.inline!.mime === "application/pdf") return { type: "file", file: { filename: "de-thi.pdf", file_data: `data:application/pdf;base64,${p.inline!.data}` } };
    return { type: "image_url", image_url: { url: `data:${p.inline!.mime};base64,${p.inline!.data}` } };
  });
  const res = env.postJson(
    `${cfg.openaiBase}/chat/completions`,
    { model: cfg.openaiModel, temperature, response_format: { type: "json_object" }, messages: [{ role: "system", content: system }, { role: "user", content }] },
    { Authorization: `Bearer ${cfg.openaiKey}` },
  );
  if (res.status !== 200) {
    let msg = res.text;
    try {
      msg = JSON.parse(res.text).error?.message || msg;
    } catch {}
    if (res.status === 429) throw new HttpError(429, "Đã hết hạn mức gọi OpenAI. Thử lại sau.");
    throw new HttpError(502, `OpenAI báo lỗi (${res.status}): ${msg.slice(0, 300)}`);
  }
  return JSON.parse(res.text).choices?.[0]?.message?.content || "";
}

function callAI(env: Env, system: string, parts: Part[], temperature = 0.2): any {
  if (env.aiMock) return mockAI(system, parts);
  const text = aiConfig(env).provider === "openai" ? callOpenAI(env, system, parts, temperature) : callGemini(env, system, parts, temperature);
  return parseJsonLoose(text);
}

// ---------------------------------------------------------------- chuẩn hoá kết quả
const LETTER = ["A", "B", "C", "D"];
function toNum(v: unknown): number | undefined {
  if (typeof v === "number" && isFinite(v)) return v;
  if (typeof v === "string") {
    const t = v.trim().replace(",", ".").replace(/[^0-9.\-]/g, "");
    if (t && isFinite(Number(t))) return Number(t);
  }
  return undefined;
}
function cleanLead(s: unknown, re: RegExp): string {
  return String(s ?? "")
    .replace(re, "")
    .trim();
}

export function normalizeDraft(raw: any, defaults: { topic?: string; level?: Level } = {}): AIDraft {
  const type: QType = raw?.type === "tf" || raw?.type === "sa" ? raw.type : "mcq";
  const level: Level = ["NB", "TH", "VD", "VDC"].includes(raw?.level) ? raw.level : defaults.level || "TH";
  const topic = TOPIC_KEYS[raw?.topic] ? raw.topic : defaults.topic || "dao-ham";
  const d: AIDraft = {
    type,
    level,
    topic,
    stem: String(raw?.stem ?? "").trim(),
    solution: String(raw?.solution ?? "").trim(),
    number: typeof raw?.number === "number" ? raw.number : toNum(raw?.number),
    sourceIndex: typeof raw?.sourceIndex === "number" ? raw.sourceIndex : undefined,
    figureNote: raw?.hasFigure ? String(raw?.figureDescription || "Đề gốc có hình vẽ.").trim() : undefined,
    errors: [],
  };
  if (type === "mcq") {
    d.options = (Array.isArray(raw?.options) ? raw.options : []).slice(0, 4).map((o: unknown) => cleanLead(o, /^\s*[A-D][.)]\s*/));
    const a = typeof raw?.answer === "number" ? raw.answer : LETTER.indexOf(String(raw?.answer ?? "").trim().toUpperCase().charAt(0));
    if (a >= 0 && a <= 3) d.answer = a;
  } else if (type === "tf") {
    d.statements = (Array.isArray(raw?.statements) ? raw.statements : []).slice(0, 4).map((o: unknown) => cleanLead(o, /^\s*[a-d][.)]\s*/));
    if (Array.isArray(raw?.tfAnswers) && raw.tfAnswers.length === 4) d.tfAnswers = raw.tfAnswers.map((x: unknown) => x === true || x === "true" || x === "Đ" || x === "D");
  } else {
    d.saAnswer = toNum(raw?.saAnswer);
    d.saDecimals = [0, 1, 2].includes(raw?.saDecimals) ? raw.saDecimals : d.saAnswer !== undefined && !Number.isInteger(d.saAnswer) ? 2 : 0;
    if (d.saAnswer !== undefined) d.saAnswer = round(d.saAnswer, d.saDecimals);
  }
  d.errors = checkDraft(d);
  return d;
}

/** Xáo trộn phương án trắc nghiệm do AI sinh (AI thường đặt đáp án đúng ở A) */
export function shuffleOptions(d: AIDraft): AIDraft {
  if (d.type !== "mcq" || !d.options || d.options.length !== 4 || d.answer === undefined) return d;
  const order = [0, 1, 2, 3];
  for (let i = 3; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  const options = order.map((k) => d.options![k]);
  const answer = order.indexOf(d.answer);
  const L = "ABCD";
  // cập nhật tham chiếu "phương án X" trong lời giải nếu có
  const solution = d.solution.replace(/(đáp án|phương án|chọn)\s+([A-D])\b/gi, (m, w, x) => `${w} ${L[order.indexOf(L.indexOf(x.toUpperCase()))]}`);
  return { ...d, options, answer, solution };
}

export function checkDraft(d: AIDraft): string[] {
  const missingKey = (d.type === "mcq" && d.answer === undefined) || (d.type === "tf" && !d.tfAnswers) || (d.type === "sa" && d.saAnswer === undefined);
  const errs = validateQuestion({ ...d, solution: d.solution || "(chưa có)", saAnswer: d.saAnswer ?? (d.type === "sa" ? 0 : undefined) });
  if (missingKey) errs.unshift("Chưa có đáp án");
  if (!d.solution) errs.push("Chưa có lời giải");
  return errs;
}

// ---------------------------------------------------------------- các tác vụ AI
const SYS_EXPERT = "Bạn là giáo viên Toán THPT Việt Nam giàu kinh nghiệm ra đề thi tốt nghiệp THPT (chương trình GDPT 2018), cẩn thận, chính xác tuyệt đối về toán học.";

export function aiExtract(env: Env, file: { mime: string; data: string }, note: string): AIDraft[] {
  const prompt = `Đây là một phần của đề thi Toán (${note || "toàn bộ tài liệu"}). Hãy TRÍCH XUẤT CHÍNH XÁC từng câu hỏi có trong tài liệu, giữ nguyên nội dung, KHÔNG tự sửa đề, KHÔNG bỏ sót câu.
- Nhận diện loại câu: Phần I trắc nghiệm nhiều phương án (mcq), Phần II đúng/sai 4 ý (tf), Phần III trả lời ngắn (sa).
- Nếu tài liệu có đáp án/lời giải của câu thì điền; nếu KHÔNG có thì để answer/tfAnswers/saAnswer = null và solution = "".
- Câu có hình vẽ, đồ thị, bảng biến thiên: hasFigure = true và mô tả chi tiết (toạ độ điểm, các giá trị trong bảng biến thiên...) trong figureDescription; bảng số liệu thì chuyển thành bảng trong stem bằng LaTeX \\begin{array}.
- Nếu một câu bị cắt ở đầu/cuối trang, vẫn trích phần nhìn thấy.
Trả về JSON dạng {"questions":[...]}.
${QUESTION_SCHEMA_TEXT}
${FORMAT_RULES}`;
  const out = callAI(env, SYS_EXPERT, [{ inline: file }, { text: prompt }], 0.1);
  return (out?.questions || []).map((q: unknown) => normalizeDraft(q));
}

export function aiAnswerKey(env: Env, file: { mime: string; data: string }) {
  const prompt = `Tìm BẢNG ĐÁP ÁN (nếu có) trong tài liệu đề thi này. Trả về JSON {"answers":[{"part":"I"|"II"|"III","number":số câu,"answer":"..."}]}.
- Phần I: answer là "A"/"B"/"C"/"D". Phần II: answer là chuỗi 4 ký tự Đ/S theo thứ tự a,b,c,d (ví dụ "ĐSĐS"). Phần III: answer là đáp số (ví dụ "2,5").
Nếu không có bảng đáp án, trả về {"answers":[]}.`;
  const out = callAI(env, SYS_EXPERT, [{ inline: file }, { text: prompt }], 0);
  return (out?.answers || []) as { part: string; number: number; answer: string }[];
}

export function aiGenerate(env: Env, spec: { topic: string; level: Level; type: QType; count: number; request?: string }): AIDraft[] {
  const typeName = { mcq: "trắc nghiệm nhiều phương án (4 phương án, 1 đáp án đúng)", tf: "đúng/sai (4 mệnh đề a, b, c, d)", sa: "trả lời ngắn (đáp số là một số)" }[spec.type];
  const prompt = `Hãy soạn ${spec.count} câu hỏi MỚI, khác nhau, loại ${typeName}, chuyên đề "${TOPIC_KEYS[spec.topic] || spec.topic}", mức độ ${spec.level} (NB=nhận biết, TH=thông hiểu, VD=vận dụng, VDC=vận dụng cao), theo định dạng đề thi tốt nghiệp THPT môn Toán.
${spec.request ? `Yêu cầu thêm của giáo viên: ${spec.request}\n` : ""}Yêu cầu chất lượng:
- Đủ dữ kiện, đáp án duy nhất, số liệu đẹp, kiểm tra điều kiện xác định và đơn vị.
- Tự giải lại để chắc chắn đáp án đúng; phương án nhiễu hợp lý (sai lầm thường gặp).
- Tránh câu bắt buộc phải nhìn hình; nếu cần hình hãy mô tả đầy đủ bằng lời trong đề.
- Câu đúng/sai nên có cả mệnh đề đúng và mệnh đề sai, mức độ tăng dần từ a đến d.
Trả về JSON {"questions":[...]} với "topic":"${spec.topic}", "level":"${spec.level}", "type":"${spec.type}".
${QUESTION_SCHEMA_TEXT}
${FORMAT_RULES}`;
  const out = callAI(env, SYS_EXPERT, [{ text: prompt }], 0.7);
  return (out?.questions || []).map((q: any) => (env.aiMock ? (x: AIDraft) => x : shuffleOptions)(normalizeDraft({ ...q, type: spec.type }, { topic: spec.topic, level: spec.level })));
}

export function aiSimilar(env: Env, sources: AIDraft[]): AIDraft[] {
  const list = sources.map((q, i) => ({ sourceIndex: i, type: q.type, level: q.level, topic: q.topic, stem: q.stem, options: q.options, statements: q.statements, figureDescription: q.figureNote }));
  const prompt = `Dưới đây là các câu hỏi gốc. Với MỖI câu gốc, hãy soạn đúng 1 câu TƯƠNG TỰ:
- Giữ nguyên dạng toán, kiến thức, loại câu (mcq/tf/sa), mức độ và mục tiêu đánh giá.
- Thay đổi số liệu, biểu thức, tham số hoặc ngữ cảnh cho phù hợp; KHÔNG thay số máy móc làm câu sai hoặc mất ý nghĩa; kiểm tra điều kiện xác định, miền giá trị, đơn vị.
- Tính lại đáp án chính xác và viết lời giải chi tiết từng bước.
- Nếu câu gốc dựa vào hình vẽ, hãy chuyển thành dữ kiện mô tả bằng lời (không cần hình).
- Ghi "sourceIndex" bằng chỉ số câu gốc tương ứng.
Câu gốc (JSON): ${JSON.stringify(list)}
Trả về JSON {"questions":[...]}.
${QUESTION_SCHEMA_TEXT}
${FORMAT_RULES}`;
  const out = callAI(env, SYS_EXPERT, [{ text: prompt }], 0.6);
  return (out?.questions || []).map((q: any, i: number) => {
    const src = sources[typeof q?.sourceIndex === "number" ? q.sourceIndex : i] || sources[0];
    const d = normalizeDraft({ ...q, type: q?.type || src.type }, { topic: src.topic, level: src.level });
    return env.aiMock ? d : shuffleOptions(d);
  });
}

function answerText(d: AIDraft): string {
  if (d.type === "mcq") return d.answer === undefined ? "?" : LETTER[d.answer];
  if (d.type === "tf") return d.tfAnswers ? d.tfAnswers.map((x) => (x ? "Đ" : "S")).join("") : "?";
  return d.saAnswer === undefined ? "?" : String(d.saAnswer).replace(".", ",");
}

/** Giải độc lập (không cho AI xem đáp án) rồi so khớp với đáp án hiện có */
export function aiSolveCheck(env: Env, drafts: AIDraft[]): { answers: (string | null)[]; checks: AICheck[] } {
  const list = drafts.map((q, i) => ({ index: i, type: q.type, stem: q.stem, options: q.options, statements: q.statements, figureDescription: q.figureNote, saDecimals: q.saDecimals }));
  const prompt = `Hãy GIẢI ĐỘC LẬP và cẩn thận từng câu sau (tự kiểm tra lại kết quả). Trả về JSON {"answers":[{"index":i,"answer":...,"brief":"tóm tắt cách giải 1-2 câu"}]}:
- mcq: answer là "A"/"B"/"C"/"D".
- tf: answer là mảng 4 giá trị true/false cho a, b, c, d.
- sa: answer là số (làm tròn theo saDecimals chữ số thập phân nếu đề yêu cầu).
Nếu đề sai, thiếu dữ kiện hoặc không có đáp án đúng, answer = null và ghi lý do trong brief.
Các câu (JSON): ${JSON.stringify(list)}`;
  const out = callAI(env, SYS_EXPERT, [{ text: prompt }], 0);
  const arr: { index: number; answer: unknown; brief?: string }[] = out?.answers || [];
  const at = new Date().toISOString();
  const answers: (string | null)[] = [];
  const checks = drafts.map((d, i) => {
    const r = arr.find((x) => x.index === i) ?? arr[i];
    if (!r || r.answer === null || r.answer === undefined) {
      answers.push(null);
      return { status: "unsolved", note: r?.brief || "AI không giải được hoặc cho rằng đề có vấn đề.", at } as AICheck;
    }
    const probe = normalizeDraft({ type: d.type, stem: "x", options: d.options, statements: d.statements, answer: r.answer, tfAnswers: r.answer, saAnswer: r.answer, saDecimals: d.saDecimals, solution: "x" });
    const solver = answerText(probe);
    answers.push(solver);
    const mine = answerText(d);
    let same = solver === mine;
    if (d.type === "sa" && d.saAnswer !== undefined && probe.saAnswer !== undefined) same = Math.abs(round(probe.saAnswer, d.saDecimals ?? 2) - d.saAnswer) < 1e-9;
    if (mine === "?") return { status: "unsolved", solverAnswer: solver, note: "Câu chưa có đáp án; AI đề xuất: " + solver, at } as AICheck;
    return { status: same ? "match" : "mismatch", solverAnswer: solver, note: r.brief, at } as AICheck;
  });
  return { answers, checks };
}

/** Viết lời giải chi tiết (và đáp án nếu thiếu) cho các câu đã trích từ đề gốc */
export function aiWriteSolutions(env: Env, drafts: AIDraft[]): AIDraft[] {
  const list = drafts.map((q, i) => ({ index: i, type: q.type, stem: q.stem, options: q.options, statements: q.statements, answer: answerText(q), figureDescription: q.figureNote, saDecimals: q.saDecimals }));
  const prompt = `Hãy VIẾT LỜI GIẢI CHI TIẾT cho từng câu dưới đây. Nếu câu đã có "answer" (khác "?") thì lời giải phải dẫn đến đúng đáp án đó; nếu thấy đáp án đã cho sai, vẫn giải đúng và ghi rõ trong lời giải "Lưu ý: đáp án đã cho có thể chưa đúng". Nếu "answer" là "?" thì tự giải và điền đáp án.
Trả về JSON {"solutions":[{"index":i,"answer":... (mcq: "A"-"D"; tf: mảng 4 true/false; sa: số),"solution":"..."}]}.
Các câu (JSON): ${JSON.stringify(list)}
${FORMAT_RULES}`;
  const out = callAI(env, SYS_EXPERT, [{ text: prompt }], 0.1);
  const arr: { index: number; answer: unknown; solution?: string }[] = out?.solutions || [];
  return drafts.map((d, i) => {
    const r = arr.find((x) => x.index === i) ?? arr[i];
    if (!r) return d;
    const merged: any = { ...d, solution: r.solution || d.solution, hasFigure: !!d.figureNote, figureDescription: d.figureNote };
    if (answerText(d).includes("?")) {
      if (d.type === "mcq") merged.answer = r.answer;
      else if (d.type === "tf") merged.tfAnswers = r.answer;
      else merged.saAnswer = r.answer;
    }
    return normalizeDraft(merged, { topic: d.topic, level: d.level });
  });
}

export function aiPing(env: Env) {
  const out = callAI(env, "Trả lời bằng JSON.", [{ text: 'Trả về đúng JSON {"ok":true,"message":"Xin chào"}.' }], 0);
  return { ok: !!out?.ok, provider: aiConfig(env).provider };
}

// ---------------------------------------------------------------- giả lập AI (kiểm thử, AI_MOCK=1)
// Dùng câu hỏi thật sinh từ các mẫu tham số hoá để giao diện trông như khi dùng AI thật.
const mockMemo: Record<string, string> = {};
let mockSeed = 7000;

function mockFromTemplate(topic?: string, type?: QType, level?: Level): any {
  const lists = [templatesBy({ topic, type }).filter((t) => !level || t.level === level), templatesBy({ topic, type }), templatesBy({ type })].filter((l) => l.length);
  for (let k = 0; k < 60; k++) {
    const list = lists[Math.min(lists.length - 1, Math.floor(k / 20))];
    const t = list[(mockSeed + k) % list.length];
    const q = generate(t.id, ++mockSeed);
    if (q.figure || q.table) continue;
    const raw = { type: q.type, stem: q.stem, options: q.options, answer: q.answer !== undefined ? "ABCD"[q.answer] : undefined, statements: q.statements, tfAnswers: q.tfAnswers, saAnswer: q.saAnswer, saDecimals: q.saDecimals, solution: q.solution, level: q.level, topic: q.topic, hasFigure: false };
    mockMemo[q.stem] = q.type === "mcq" ? "ABCD"[q.answer!] : q.type === "tf" ? JSON.stringify(q.tfAnswers) : String(q.saAnswer);
    return raw;
  }
  throw new HttpError(500, "Giả lập AI không tạo được câu.");
}

function mockAI(system: string, parts: Part[]): any {
  void system;
  const text = parts.map((p) => p.text || "").join("\n");
  const listIn = (re: RegExp) => {
    const m = text.match(re);
    return m ? JSON.parse(m[1]) : [];
  };
  const answerOf = (x: any) => {
    const a = mockMemo[x.stem];
    if (a === undefined) return x.type === "mcq" ? "A" : x.type === "tf" ? [true, true, false, true] : 1;
    return x.type === "tf" ? JSON.parse(a) : x.type === "sa" ? Number(a) : a;
  };
  if (text.includes("VIẾT LỜI GIẢI"))
    return { solutions: listIn(/Các câu \(JSON\): (\[[\s\S]*?\])\n/).map((x: any) => ({ index: x.index, answer: answerOf(x), solution: "Lời giải chi tiết (giả lập): áp dụng công thức phù hợp và tính toán từng bước." })) };
  if (text.includes("BẢNG ĐÁP ÁN")) return { answers: [] };
  if (text.includes("GIẢI ĐỘC LẬP")) return { answers: listIn(/Các câu \(JSON\): (\[[\s\S]*\])/).map((x: any) => ({ index: x.index, answer: answerOf(x), brief: "Giải lại độc lập, kết quả khớp." })) };
  if (text.includes("TƯƠNG TỰ")) return { questions: listIn(/Câu gốc \(JSON\): (\[[\s\S]*?\])\n/).map((x: any) => ({ ...mockFromTemplate(x.topic, x.type, x.level), sourceIndex: x.sourceIndex })) };
  if (text.includes("TRÍCH XUẤT")) {
    const plan: [string, QType][] = [
      ["dao-ham", "mcq"],
      ["oxyz", "mcq"],
      ["tich-phan", "tf"],
      ["xac-suat", "sa"],
    ];
    return { questions: plan.map(([t, ty], i) => ({ ...mockFromTemplate(t, ty), number: i + 1 })) };
  }
  if (text.includes("Hãy soạn")) {
    const n = Number(text.match(/soạn (\d+)/)?.[1] || 2);
    const type = (text.match(/"type":"(mcq|tf|sa)"/)?.[1] || "mcq") as QType;
    const topic = text.match(/"topic":"([a-z-]+)"/)?.[1];
    return { questions: Array.from({ length: n }, () => mockFromTemplate(topic, type)) };
  }
  return { ok: true, message: "mock" };
}
