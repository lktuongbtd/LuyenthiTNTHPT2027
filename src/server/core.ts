// Bộ xử lý mọi yêu cầu API: { action, token, ...dữ liệu } -> dữ liệu trả về.
// Phân quyền được kiểm tra TẠI ĐÂY (phía máy chủ) cho từng lệnh.
import { Env, HttpError } from "./env";
import { signToken, hashPassword, checkPassword, publicUser, requireAuth, requireTeacher, verifyToken } from "./auth";
import * as S from "./services";
import * as AI from "./ai";
import { TEMPLATES, TEMPLATE_MAP, standardExamItems, variantItems, validateQuestion } from "../lib/math/engine";
import { DEFAULT_POINTS } from "../lib/types";
import type { Assignment, Attempt, BankQuestion, ClassGroup, Exam, ExamItem, Level, QType, Response, Topic, User } from "../lib/types";

export const API_VERSION = "2.0.0";

type Req = Record<string, any> & { action: string; token?: string };
type H = (env: Env, r: Req) => unknown;

const str = (v: unknown, max = 5000) => (typeof v === "string" ? v.slice(0, max) : "");
const email = (v: unknown) => str(v, 120).trim().toLowerCase();
const isEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
/** Tên đăng nhập: email hoặc chuỗi không dấu 3–40 ký tự (chữ, số, . _ -) */
const isLoginId = (e: string) => isEmail(e) || /^[a-z0-9][a-z0-9._-]{2,39}$/.test(e);
function slug(s: string) {
  return s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "");
}
const LEVELS: Level[] = ["NB", "TH", "VD", "VDC"];
const TYPES: QType[] = ["mcq", "tf", "sa"];

function classCode(env: Env) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  for (;;) {
    const hex = env.randomId();
    let c = "";
    for (let i = 0; i < 6; i++) c += chars[parseInt(hex.slice(i * 2, i * 2 + 2), 16) % chars.length];
    if (!env.store.all<ClassGroup>("classes").some((x) => x.code === c)) return c;
  }
}

function userByEmail(env: Env, e: string): User | undefined {
  return env.store.findBy<User>("users", e).find((u) => u.email === e);
}

function sanitizeSvg(svg: string): string {
  const s = svg.trim();
  if (!s) return "";
  if (!/^<svg[\s>]/i.test(s)) throw new HttpError(400, "Hình vẽ phải là mã SVG bắt đầu bằng <svg.");
  return s
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, "")
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|xlink:href)\s*=\s*("|')\s*javascript:[^"']*\2/gi, "");
}

/** Chuẩn hoá dữ liệu câu hỏi gửi lên (giáo viên soạn hoặc từ AI) */
function parseQuestion(b: Record<string, any>) {
  const type = TYPES.includes(b.type) ? (b.type as QType) : null;
  if (!type) throw new HttpError(400, "Loại câu hỏi không hợp lệ.");
  const q: Omit<BankQuestion, "id" | "createdBy" | "createdAt" | "updatedAt"> = {
    type,
    level: LEVELS.includes(b.level) ? b.level : "TH",
    topic: str(b.topic, 60) || "dao-ham",
    stem: str(b.stem, 8000),
    solution: str(b.solution, 12000),
    figure: b.figure ? sanitizeSvg(str(b.figure, 200000)) || undefined : undefined,
    figureNote: str(b.figureNote, 2000) || undefined,
    verified: !!b.verified,
    origin: b.origin === "ai" || b.origin === "pdf" ? b.origin : "manual",
    aiCheck: b.aiCheck && typeof b.aiCheck === "object" ? { status: b.aiCheck.status, solverAnswer: str(b.aiCheck.solverAnswer, 50), note: str(b.aiCheck.note, 1000), at: str(b.aiCheck.at, 40) } : undefined,
  };
  if (type === "mcq") {
    q.options = Array.isArray(b.options) ? b.options.slice(0, 4).map((x: unknown) => str(x, 2000)) : [];
    q.answer = b.answer === null || b.answer === undefined || b.answer === "" ? undefined : Number(b.answer);
  } else if (type === "tf") {
    q.statements = Array.isArray(b.statements) ? b.statements.slice(0, 4).map((x: unknown) => str(x, 2000)) : [];
    q.tfAnswers = Array.isArray(b.tfAnswers) ? b.tfAnswers.slice(0, 4).map((x: unknown) => x === true) : [];
  } else {
    const raw = String(b.saAnswer ?? "").replace(",", ".").trim();
    q.saAnswer = raw === "" ? NaN : Number(raw);
    q.saDecimals = Math.min(3, Math.max(0, Number(b.saDecimals) || 0));
  }
  return { q, errors: validateQuestion(q) };
}

function parseExam(env: Env, b: Record<string, any>) {
  const title = str(b.title, 200).trim(),
    code = str(b.code, 40).trim();
  if (!title) throw new HttpError(400, "Vui lòng nhập tên đề.");
  if (!code) throw new HttpError(400, "Vui lòng nhập mã đề.");
  const duration = Math.round(Number(b.duration));
  if (!(duration >= 5 && duration <= 300)) throw new HttpError(400, "Thời gian làm bài phải từ 5 đến 300 phút.");
  const raw = Array.isArray(b.items) ? (b.items as ExamItem[]) : [];
  if (!raw.length) throw new HttpError(400, "Đề cần ít nhất 1 câu hỏi.");
  if (raw.length > 100) throw new HttpError(400, "Đề tối đa 100 câu.");
  const items: ExamItem[] = raw.map((it, i) => {
    if (it?.kind === "tpl") {
      if (!TEMPLATE_MAP[it.tpl]) throw new HttpError(400, `Câu ${i + 1}: mẫu không tồn tại.`);
      return { kind: "tpl", tpl: it.tpl, seed: Math.abs(Math.round(Number(it.seed))) || 1 };
    }
    if (it?.kind === "bank") {
      if (!env.store.get("questions", it.qid)) throw new HttpError(400, `Câu ${i + 1}: câu hỏi ngân hàng không tồn tại.`);
      return { kind: "bank", qid: it.qid };
    }
    throw new HttpError(400, `Câu ${i + 1}: dữ liệu không hợp lệ.`);
  });
  return { title, code, duration, items, description: str(b.description, 2000), points: S.normalizePoints(b.points), published: b.published !== false, guest: !!b.guest };
}

function assertPublishable(env: Env, e: Pick<Exam, "items" | "published">) {
  if (!e.published) return;
  const p = S.examProblems(env, e as Exam);
  if (p.length) throw new HttpError(422, "Đề còn câu chưa xác thực nên chưa thể công khai/giao bài: " + p.slice(0, 5).join("; ") + (p.length > 5 ? "…" : ""));
}

function parseTopic(b: Record<string, any>) {
  const name = str(b.name, 200).trim();
  if (!name) throw new HttpError(400, "Vui lòng nhập tên chuyên đề.");
  const lines = (v: unknown) => (Array.isArray(v) ? v : String(v ?? "").split("\n")).map((x) => str(x, 2000).trim()).filter(Boolean).slice(0, 50);
  const examples = Array.isArray(b.examples) ? b.examples.map((e: any) => ({ problem: str(e?.problem, 4000), solution: str(e?.solution, 8000) })).filter((e: any) => e.problem.trim()) : [];
  const levels = Array.isArray(b.levels) ? (b.levels as Level[]).filter((l) => LEVELS.includes(l)) : LEVELS;
  return { name, summary: str(b.summary, 2000), keyPoints: lines(b.keyPoints), formulas: lines(b.formulas), examples, levels };
}

function maskKey(k: string) {
  return k ? k.slice(0, 4) + "••••" + k.slice(-4) : "";
}

function drafts(list: unknown): AI.AIDraft[] {
  if (!Array.isArray(list) || !list.length) throw new HttpError(400, "Thiếu danh sách câu hỏi.");
  if (list.length > 8) throw new HttpError(400, "Mỗi lần xử lý tối đa 8 câu để tránh quá thời gian chạy của Apps Script.");
  return list.map((x) => AI.normalizeDraft(x));
}

function fileArg(r: Req) {
  const mime = str(r.mime, 60);
  const data = str(r.data, 30_000_000);
  if (!/^(application\/pdf|image\/(png|jpe?g|webp))$/.test(mime)) throw new HttpError(400, "Chỉ hỗ trợ tệp PDF hoặc ảnh PNG/JPG/WEBP.");
  if (!data) throw new HttpError(400, "Thiếu nội dung tệp.");
  if (data.length > 26_000_000) throw new HttpError(413, "Tệp quá lớn (tối đa khoảng 18 MB mỗi lần gửi). Hãy chia nhỏ số trang.");
  return { mime, data };
}


function guestAttempt(env: Env, r: Req): Attempt {
  const a = env.store.get<Attempt>("attempts", r.id);
  if (!a || !a.guestKey || a.guestKey !== r.key) throw new HttpError(404, "Không tìm thấy bài luyện trên máy này.");
  return a;
}

function cleanResponses(a: Attempt, list: unknown): Response[] {
  if (!Array.isArray(list) || list.length !== a.meta.length) return a.responses;
  return (list as Response[]).map((x, i) => {
    const t = a.meta[i].type;
    if (t === "mcq") return { mcq: typeof x?.mcq === "number" && x.mcq >= 0 && x.mcq <= 3 ? x.mcq : null };
    if (t === "tf") return { tf: [0, 1, 2, 3].map((k) => (typeof x?.tf?.[k] === "boolean" ? x.tf![k] : null)) };
    return { sa: typeof x?.sa === "string" ? x.sa.slice(0, 8) : "" };
  });
}

/** Chỉ gửi email tới tài khoản GIÁO VIÊN có trong hệ thống (tránh bị lợi dụng gửi thư rác) */
function checkTeacherEmail(env: Env, te: string) {
  if (!isEmail(te)) throw new HttpError(400, "Email thầy/cô không hợp lệ.");
  const t = userByEmail(env, te);
  if (!t || t.role !== "teacher") throw new HttpError(404, "Email này chưa là tài khoản giáo viên trong hệ thống. Hãy hỏi lại thầy/cô email đã đăng ký.");
}

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

function autoMail(env: Env, a: Attempt, site: string) {
  if (!a.teacherEmail || a.mailedAt || a.status !== "submitted" || !a.result || !env.sendMail) return;
  const r = a.result;
  const parts = { mcq: [0, 0, 0], tf: [0, 0, 0], sa: [0, 0, 0] } as Record<string, number[]>;
  a.meta.forEach((m, i) => {
    const q = r.perQuestion[i];
    parts[m.type][0] += q.score;
    parts[m.type][1] += q.max;
    if (q.correct) parts[m.type][2]++;
  });
  const fmt = (x: number) => String(Math.round(x * 100) / 100).replace(".", ",");
  const mins = Math.round(r.durationSec / 60);
  const link = /^https:\/\//.test(site) ? `<p><a href="${esc(site)}">Mở trang Luyện Toán TN.THPT2027</a></p>` : "";
  const html = `<div style="font-family:Arial,sans-serif;font-size:14px;color:#0f172a">
<h2 style="color:#2448d8;margin:0 0 8px">Kết quả luyện đề: ${esc(a.title)}</h2>
<table cellpadding="6" style="border-collapse:collapse;border:1px solid #cbd5e1">
<tr><td><b>Học sinh</b></td><td>${esc(a.guestName || "(không ghi tên)")}</td></tr>
<tr><td><b>Lớp</b></td><td>${esc(a.guestClass || "")}</td></tr>
<tr><td><b>Điểm</b></td><td style="font-size:20px;color:#16a34a"><b>${fmt(r.score10)}</b> / 10</td></tr>
<tr><td><b>Câu đúng hoàn toàn</b></td><td>${r.correctCount}/${a.meta.length} (sai ${r.wrongCount}, bỏ trống ${r.blankCount})</td></tr>
<tr><td><b>Phần I – Trắc nghiệm</b></td><td>${fmt(parts.mcq[0])}/${fmt(parts.mcq[1])} điểm</td></tr>
<tr><td><b>Phần II – Đúng/Sai</b></td><td>${fmt(parts.tf[0])}/${fmt(parts.tf[1])} điểm</td></tr>
<tr><td><b>Phần III – Trả lời ngắn</b></td><td>${fmt(parts.sa[0])}/${fmt(parts.sa[1])} điểm</td></tr>
<tr><td><b>Thời gian làm bài</b></td><td>${mins} phút · nộp lúc ${esc(new Date(a.submittedAt!).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }))}</td></tr>
</table>${link}<p style="color:#64748b;font-size:12px">Thư gửi tự động từ hệ thống Luyện Toán TN.THPT2027 (học sinh luyện không cần đăng nhập). Kết quả cũng có trong mục Báo cáo của giáo viên.</p></div>`;
  try {
    if (env.mailQuota && env.mailQuota() < 1) throw new Error("Hết hạn mức gửi thư trong ngày của tài khoản Google chạy máy chủ.");
    env.sendMail(a.teacherEmail, `[Luyện Toán] ${a.guestName || "Học sinh"}${a.guestClass ? " – " + a.guestClass : ""}: ${fmt(r.score10)} điểm – ${a.title}`, html);
    a.mailedAt = S.now();
    a.mailError = undefined;
  } catch (e) {
    a.mailError = "Chưa gửi được email: " + ((e as Error).message || String(e)).slice(0, 200);
  }
  env.store.put("attempts", a, "guest");
}

// =====================================================================
const H: Record<string, H> = {
  // ---------- công khai ----------
  ping: (env) => ({ ok: true, name: "Luyện Toán TN.THPT2027", version: API_VERSION, hasTeacher: env.store.all<User>("users").some((u) => u.role === "teacher") }),

  "auth.login": (env, r) => {
    const u = userByEmail(env, email(r.email));
    if (!u || !checkPassword(env, str(r.password, 200), u.passwordHash)) throw new HttpError(401, "Email hoặc mật khẩu không đúng.");
    return { token: signToken(env, u.id, u.role), user: publicUser(u) };
  },

  "auth.register": (env, r) => {
    if (env.prop("ALLOW_REGISTER") === "false") throw new HttpError(403, "Hệ thống đang tắt chức năng tự đăng ký. Hãy liên hệ giáo viên để được cấp tài khoản.");
    const name = str(r.name, 80).trim(),
      e = email(r.email),
      pw = str(r.password, 200);
    if (name.length < 2) throw new HttpError(400, "Vui lòng nhập họ tên (tối thiểu 2 ký tự).");
    if (!isLoginId(e)) throw new HttpError(400, "Email/tên đăng nhập không hợp lệ (tên đăng nhập viết liền không dấu, 3–40 ký tự).");
    if (pw.length < 6) throw new HttpError(400, "Mật khẩu cần tối thiểu 6 ký tự.");
    if (userByEmail(env, e)) throw new HttpError(409, "Email/tên đăng nhập đã được sử dụng.");
    let classIds: string[] = [];
    const code = str(r.classCode, 20).trim().toUpperCase();
    if (code) {
      const c = env.store.all<ClassGroup>("classes").find((x) => x.code === code);
      if (!c) throw new HttpError(404, "Mã lớp không tồn tại.");
      classIds = [c.id];
    }
    const u: User = { id: "u_" + env.randomId(), name, email: e, role: "student", passwordHash: hashPassword(env, pw), classIds, createdAt: S.now() };
    env.store.put("users", u, e);
    return { token: signToken(env, u.id, u.role), user: publicUser(u) };
  },

  /** Tạo tài khoản quản trị đầu tiên bằng mã thiết lập (xem trong nhật ký khi chạy hàm setup ở Apps Script) */
  "auth.bootstrap": (env, r) => {
    if (env.store.all<User>("users").some((u) => u.role === "teacher")) throw new HttpError(409, "Hệ thống đã có tài khoản giáo viên. Hãy đăng nhập.");
    const code = env.prop("SETUP_CODE");
    if (!code) throw new HttpError(400, "Chưa có mã thiết lập. Mở Apps Script và chạy hàm setup một lần để tạo mã.");
    if (str(r.setupCode, 64).trim().toUpperCase() !== code.toUpperCase()) throw new HttpError(403, "Mã thiết lập không đúng.");
    const name = str(r.name, 80).trim(),
      e = email(r.email),
      pw = str(r.password, 200);
    if (name.length < 2 || !isEmail(e) || pw.length < 8) throw new HttpError(400, "Cần họ tên, email hợp lệ và mật khẩu tối thiểu 8 ký tự.");
    const u: User = { id: "u_" + env.randomId(), name, email: e, role: "teacher", passwordHash: hashPassword(env, pw), classIds: [], createdAt: S.now() };
    env.store.put("users", u, e);
    return { token: signToken(env, u.id, u.role), user: publicUser(u) };
  },


  // ---------- công khai: cấu hình hiển thị ----------
  "public.config": (env) => {
    let music: { title: string; url: string }[] = [];
    try {
      music = JSON.parse(env.prop("MUSIC_JSON") || "[]");
    } catch {
      music = [];
    }
    return { music, guestEnabled: env.prop("GUEST_ENABLED") !== "false", allowRegister: env.prop("ALLOW_REGISTER") !== "false" };
  },

  // ---------- luyện tự do (không đăng nhập) ----------
  "guest.start": (env, r) => {
    if (env.prop("GUEST_ENABLED") === "false") throw new HttpError(403, "Giáo viên đang tắt chức năng luyện không cần đăng nhập.");
    const e = env.store.get<Exam>("exams", r.examId);
    if (!e || !e.guest || !e.published || S.examProblems(env, e).length) throw new HttpError(404, "Đề này cần đăng nhập để làm.");
    const day = new Date().toISOString().slice(0, 10);
    const cnt = Number(env.prop("GUEST_" + day) || 0);
    if (cnt >= 3000) throw new HttpError(429, "Hôm nay hệ thống đã đạt giới hạn lượt luyện tự do. Hãy đăng nhập để làm bài.");
    env.setProp("GUEST_" + day, String(cnt + 1));
    const teacherEmail = email(r.teacherEmail);
    if (teacherEmail) checkTeacherEmail(env, teacherEmail);
    const guest: User = { id: "guest", email: "", name: str(r.name, 80).trim() || "Khách", role: "student", passwordHash: "", classIds: [], createdAt: "" };
    const a = S.createAttempt(env, guest, { title: `${e.code} · ${e.title}`, mode: "exam", items: S.toAttemptItems(env, e.items), points: e.points, duration: e.duration, examId: e.id });
    a.guestKey = env.randomId() + env.randomId();
    a.guestName = str(r.name, 80).trim();
    a.guestClass = str(r.className, 40).trim();
    a.teacherEmail = teacherEmail || undefined;
    env.store.put("attempts", a, "guest");
    return { attempt: { id: a.id, key: a.guestKey } };
  },

  "guest.get": (env, r) => {
    const a = guestAttempt(env, r);
    S.finalizeIfExpired(env, a);
    if (a.status === "submitted") autoMail(env, a, str(r.site, 300));
    return { attempt: { ...S.attemptView(env, a), guest: { name: a.guestName, className: a.guestClass, teacherEmail: a.teacherEmail, mailedAt: a.mailedAt, mailError: a.mailError } }, student: null };
  },

  "guest.save": (env, r) => {
    const a = guestAttempt(env, r);
    S.finalizeIfExpired(env, a);
    if (a.status !== "in_progress") throw new HttpError(409, "Bài đã nộp, không thể sửa.");
    a.responses = cleanResponses(a, r.responses);
    if (Array.isArray(r.flags) && r.flags.length === a.meta.length) a.flags = r.flags.map(Boolean);
    env.store.put("attempts", a, "guest");
    return { savedAt: S.now() };
  },

  "guest.submit": (env, r) => {
    const a = guestAttempt(env, r);
    S.submitAttempt(env, a);
    autoMail(env, a, str(r.site, 300));
    return { attempt: { ...S.attemptView(env, a), guest: { name: a.guestName, className: a.guestClass, teacherEmail: a.teacherEmail, mailedAt: a.mailedAt, mailError: a.mailError } } };
  },

  /** Học sinh điền email thầy/cô sau khi làm xong để gửi điểm */
  "guest.mail": (env, r) => {
    const a = guestAttempt(env, r);
    if (a.status !== "submitted") throw new HttpError(409, "Hãy nộp bài trước khi gửi kết quả.");
    if (a.mailedAt) return { mailedAt: a.mailedAt, teacherEmail: a.teacherEmail };
    const te = email(r.teacherEmail);
    checkTeacherEmail(env, te);
    a.teacherEmail = te;
    if (str(r.name, 80).trim()) a.guestName = str(r.name, 80).trim();
    if (str(r.className, 40).trim()) a.guestClass = str(r.className, 40).trim();
    a.mailError = undefined;
    autoMail(env, a, str(r.site, 300));
    if (a.mailError) throw new HttpError(502, a.mailError);
    return { mailedAt: a.mailedAt, teacherEmail: a.teacherEmail };
  },

  // ---------- người dùng ----------
  "auth.me": (env, r) => {
    const s = verifyToken(env, r.token);
    const u = s ? env.store.get<User>("users", s.uid) : undefined;
    return { user: u ? publicUser(u) : null };
  },

  "auth.changePassword": (env, r) => {
    const u = requireAuth(env, r.token);
    if (!checkPassword(env, str(r.oldPassword, 200), u.passwordHash)) throw new HttpError(400, "Mật khẩu hiện tại không đúng.");
    const pw = str(r.newPassword, 200);
    if (pw.length < 6) throw new HttpError(400, "Mật khẩu mới cần tối thiểu 6 ký tự.");
    u.passwordHash = hashPassword(env, pw);
    env.store.put("users", u, u.email);
    return { ok: true };
  },

  "exams.list": (env, r) => {
    const s = verifyToken(env, r.token);
    const u = s ? env.store.get<User>("users", s.uid) || null : null;
    const mine = u ? env.store.findBy<Attempt>("attempts", u.id) : [];
    return {
      exams: env.store
        .all<Exam>("exams")
        .filter((e) => S.canSeeExam(e, u))
        .map((e) => {
          const at = mine.filter((a) => a.examId === e.id);
          const done = at.filter((a) => a.status === "submitted");
          return { ...S.examSummary(env, e), myAttempts: done.length, myBest: done.length ? Math.max(...done.map((a) => a.result!.score10)) : null, inProgressId: at.find((a) => a.status === "in_progress")?.id || null };
        }),
    };
  },

  "exams.get": (env, r) => {
    const s = verifyToken(env, r.token);
    const u = s ? env.store.get<User>("users", s.uid) || null : null;
    const all = env.store.all<Exam>("exams");
    const e = all.find((x) => x.id === r.id);
    if (!e || !S.canSeeExam(e, u)) throw new HttpError(404, "Không tìm thấy đề.");
    const parent = e.parentId ? all.find((x) => x.id === e.parentId) : undefined;
    const mine = u ? env.store.findBy<Attempt>("attempts", u.id).filter((a) => a.examId === e.id) : [];
    return {
      exam: S.examSummary(env, e),
      points: e.points,
      problems: u?.role === "teacher" ? S.examProblems(env, e) : [],
      parent: parent ? S.examSummary(env, parent) : null,
      variants: all.filter((x) => x.parentId === e.id && S.canSeeExam(x, u)).map((x) => S.examSummary(env, x)),
      attempts: mine.map((a) => ({ id: a.id, status: a.status, startedAt: a.startedAt, submittedAt: a.submittedAt, score10: a.result?.score10 ?? null })),
    };
  },

  "exams.variant": (env, r) => {
    const u = requireAuth(env, r.token);
    const all = env.store.all<Exam>("exams");
    const src = all.find((x) => x.id === r.id);
    if (!src || !S.canSeeExam(src, u)) throw new HttpError(404, "Không tìm thấy đề.");
    const root = (src.parentId && all.find((x) => x.id === src.parentId)) || src;
    if (!root.items.some((it) => it.kind === "tpl"))
      throw new HttpError(422, "Đề này gồm toàn câu ngân hàng/AI nên không tự đổi số được. Giáo viên có thể sinh đề tương tự bằng AI ở mục Quản trị → Nhận dạng PDF / Sinh câu AI.");
    const sib = all.filter((x) => x.parentId === root.id);
    if (u.role === "student" && sib.filter((x) => x.createdBy === u.id).length >= 20) throw new HttpError(429, "Bạn đã tạo tối đa 20 đề tương đương cho đề này.");
    const n = sib.length + 1;
    const items = variantItems(root.items, (Date.now() % 1_000_000) + n);
    const problems: string[] = [];
    try {
      const qs = S.resolveExamItems(env, items);
      qs.forEach((q, i) => {
        const errs = validateQuestion(q);
        if (errs.length) problems.push(`Câu ${i + 1}: ${errs.join(", ")}`);
      });
    } catch (e) {
      problems.push((e as Error).message);
    }
    if (problems.length) throw new HttpError(422, "Không tạo được đề tương đương hợp lệ: " + problems.join("; "));
    const exam: Exam = {
      id: "e_" + env.randomId(),
      code: `${root.code}-TĐ${n}`,
      title: `${root.title} – Đề tương đương ${n}`,
      description: `Đề tương đương của ${root.code}: giữ nguyên dạng toán, mức độ và mục tiêu đánh giá; thay đổi số liệu. Mọi câu tự sinh đã được hệ thống xác thực tự động.`,
      duration: root.duration,
      items,
      points: { ...root.points, tf: [...root.points.tf] },
      parentId: root.id,
      createdBy: u.id,
      ownerOnly: u.role === "student",
      source: "variant",
      published: u.role === "student" ? true : S.examProblems(env, root).length === 0,
      createdAt: S.now(),
    };
    env.store.put("exams", exam);
    return { exam: S.examSummary(env, exam) };
  },

  "attempts.list": (env, r) => {
    const u = requireAuth(env, r.token);
    return {
      attempts: env.store
        .findBy<Attempt>("attempts", u.id)
        .map((a) => S.finalizeIfExpired(env, a))
        .sort((a, b) => (a.startedAt < b.startedAt ? 1 : -1))
        .map((a) => ({
          id: a.id,
          title: a.title,
          mode: a.mode,
          examId: a.examId,
          status: a.status,
          startedAt: a.startedAt,
          submittedAt: a.submittedAt,
          deadline: a.deadline,
          questionCount: a.meta.length,
          answered: a.responses.filter((x) => (x.mcq ?? null) !== null || (x.tf || []).some((y) => y !== null) || !!x.sa?.trim()).length,
          result: a.result ? { score10: a.result.score10, score: a.result.score, max: a.result.max, correctCount: a.result.correctCount, durationSec: a.result.durationSec } : null,
        })),
    };
  },

  "attempts.create": (env, r) => {
    const u = requireAuth(env, r.token);
    if (r.examId) {
      const e = env.store.get<Exam>("exams", r.examId);
      if (!e || !S.canSeeExam(e, u)) throw new HttpError(404, "Không tìm thấy đề.");
      if (u.role !== "teacher" && S.examProblems(env, e).length) throw new HttpError(409, "Đề đang chờ giáo viên duyệt, chưa thể làm bài.");
      if (!r.fresh) {
        const open = env.store.findBy<Attempt>("attempts", u.id).find((a) => a.examId === e.id && a.status === "in_progress");
        if (open && S.finalizeIfExpired(env, open).status === "in_progress") return { attempt: { id: open.id }, resumed: true };
      }
      let assignmentId: string | undefined;
      if (r.assignmentId) {
        const as = env.store.get<Assignment>("assignments", r.assignmentId);
        if (as && as.examId === e.id && u.classIds.includes(as.classId)) assignmentId = as.id;
      }
      const a = S.createAttempt(env, u, { title: `${e.code} · ${e.title}`, mode: "exam", items: S.toAttemptItems(env, e.items), points: e.points, duration: e.duration, examId: e.id, assignmentId });
      return { attempt: { id: a.id } };
    }
    if (r.topicId) {
      const t = env.store.get<Topic>("topics", r.topicId);
      if (!t) throw new HttpError(404, "Không tìm thấy chuyên đề.");
      const allowed = t.levels.length ? t.levels : LEVELS;
      const levels = (Array.isArray(r.levels) && r.levels.length ? (r.levels as Level[]) : allowed).filter((l) => allowed.includes(l));
      if (!levels.length) throw new HttpError(400, "Mức độ đã chọn chưa được giáo viên mở cho chuyên đề này.");
      const count = Math.min(30, Math.max(3, Number(r.count) || 10));
      const duration = Math.min(120, Math.max(5, Number(r.duration) || count * 3));
      const items = S.practiceItems(env, t.key, levels, count, Math.floor(Math.random() * 2e9));
      const a = S.createAttempt(env, u, { title: `Luyện tập: ${t.name}`, mode: "practice", items, points: DEFAULT_POINTS, duration, topicId: t.id });
      return { attempt: { id: a.id } };
    }
    throw new HttpError(400, "Thiếu đề hoặc chuyên đề cần làm.");
  },

  "attempts.get": (env, r) => {
    const u = requireAuth(env, r.token);
    const a = env.store.get<Attempt>("attempts", r.id);
    if (!a || (a.userId !== u.id && u.role !== "teacher")) throw new HttpError(404, "Không tìm thấy bài làm.");
    S.finalizeIfExpired(env, a);
    const owner = env.store.get<User>("users", a.userId);
    return { attempt: S.attemptView(env, a), student: owner ? { id: owner.id, name: owner.name } : null };
  },

  "attempts.save": (env, r) => {
    const u = requireAuth(env, r.token);
    const a = env.store.get<Attempt>("attempts", r.id);
    if (!a || a.userId !== u.id) throw new HttpError(404, "Không tìm thấy bài làm.");
    S.finalizeIfExpired(env, a);
    if (a.status !== "in_progress") throw new HttpError(409, "Bài đã nộp, không thể sửa.");
    if (Array.isArray(r.responses) && r.responses.length === a.meta.length) {
      a.responses = (r.responses as Response[]).map((x, i) => {
        const t = a.meta[i].type;
        if (t === "mcq") return { mcq: typeof x?.mcq === "number" && x.mcq >= 0 && x.mcq <= 3 ? x.mcq : null };
        if (t === "tf") return { tf: [0, 1, 2, 3].map((k) => (typeof x?.tf?.[k] === "boolean" ? x.tf![k] : null)) };
        return { sa: typeof x?.sa === "string" ? x.sa.slice(0, 8) : "" };
      });
    }
    if (Array.isArray(r.flags) && r.flags.length === a.meta.length) a.flags = r.flags.map(Boolean);
    env.store.put("attempts", a, a.userId);
    return { savedAt: S.now() };
  },

  "attempts.submit": (env, r) => {
    const u = requireAuth(env, r.token);
    const a = env.store.get<Attempt>("attempts", r.id);
    if (!a || a.userId !== u.id) throw new HttpError(404, "Không tìm thấy bài làm.");
    S.submitAttempt(env, a);
    return { attempt: S.attemptView(env, a) };
  },

  "me.stats": (env, r) => ({ stats: S.studentStats(env, requireAuth(env, r.token).id) }),

  "me.assignments": (env, r) => {
    const u = requireAuth(env, r.token);
    const exams = env.store.all<Exam>("exams");
    const classes = env.store.all<ClassGroup>("classes");
    const mine = env.store.findBy<Attempt>("attempts", u.id).filter((x) => x.status === "submitted");
    return {
      assignments: env.store
        .all<Assignment>("assignments")
        .filter((a) => u.classIds.includes(a.classId))
        .map((a) => {
          const ex = exams.find((e) => e.id === a.examId);
          const done = mine.filter((x) => x.examId === a.examId);
          return { id: a.id, title: a.title, dueAt: a.dueAt, examId: a.examId, examTitle: ex ? `${ex.code} · ${ex.title}` : "(đề đã xoá)", className: classes.find((c) => c.id === a.classId)?.name || "", done: done.length > 0, best: done.length ? Math.max(...done.map((x) => x.result!.score10)) : null, createdAt: a.createdAt };
        })
        .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)),
      classes: classes.filter((c) => u.classIds.includes(c.id)).map((c) => ({ id: c.id, name: c.name })),
    };
  },

  "classes.join": (env, r) => {
    const u = requireAuth(env, r.token);
    const code = str(r.code, 20).trim().toUpperCase();
    const c = env.store.all<ClassGroup>("classes").find((x) => x.code === code);
    if (!c) throw new HttpError(404, "Mã lớp không tồn tại.");
    if (u.classIds.includes(c.id)) throw new HttpError(409, "Bạn đã ở trong lớp này.");
    u.classIds.push(c.id);
    env.store.put("users", u, u.email);
    return { class: { id: c.id, name: c.name } };
  },

  "topics.list": (env, r) => {
    const s = verifyToken(env, r.token);
    const atts = s ? env.store.findBy<Attempt>("attempts", s.uid).filter((a) => a.status === "submitted" && a.result) : [];
    const bank = env.store.all<BankQuestion>("questions");
    return {
      topics: env.store
        .all<Topic>("topics")
        .sort((a, b) => a.order - b.order)
        .map((t) => {
          let total = 0,
            earned = 0,
            max = 0;
          for (const a of atts)
            a.meta.forEach((q, i) => {
              if (q.topic !== t.key) return;
              total++;
              earned += a.result!.perQuestion[i].score;
              max += a.result!.perQuestion[i].max;
            });
          return { id: t.id, key: t.key, name: t.name, summary: t.summary, order: t.order, levels: t.levels, templateCount: TEMPLATES.filter((x) => x.topic === t.key).length, bankCount: bank.filter((q) => q.topic === t.key && q.verified).length, progress: { answered: total, rate: max ? earned / max : null } };
        }),
    };
  },

  "topics.get": (env, r) => {
    const t = env.store.get<Topic>("topics", r.id);
    if (!t) throw new HttpError(404, "Không tìm thấy chuyên đề.");
    return { topic: t, templates: TEMPLATES.filter((x) => x.topic === t.key).map((x) => ({ id: x.id, title: x.title, level: x.level, type: x.type })), bankCount: env.store.all<BankQuestion>("questions").filter((q) => q.topic === t.key && q.verified).length };
  },

  // ---------- giáo viên: ngân hàng câu hỏi ----------
  "admin.questions.list": (env, r) => {
    requireTeacher(env, r.token);
    const q = str(r.q, 200).toLowerCase();
    return {
      questions: env.store
        .all<BankQuestion>("questions")
        .filter((x) => (!r.topic || x.topic === r.topic) && (!r.type || x.type === r.type) && (!r.level || x.level === r.level) && (!q || x.stem.toLowerCase().includes(q)) && (r.verified === undefined || r.verified === "" || String(x.verified) === String(r.verified)))
        .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1)),
    };
  },

  "admin.questions.validate": (env, r) => {
    requireTeacher(env, r.token);
    const { errors } = parseQuestion(r.question || {});
    return { valid: !errors.length, errors };
  },

  "admin.questions.save": (env, r) => {
    const u = requireTeacher(env, r.token);
    const { q, errors } = parseQuestion(r.question || {});
    if (errors.length) throw new HttpError(422, "Câu hỏi chưa hợp lệ: " + errors.join("; "));
    const id = str(r.question?.id, 40);
    const cur = id ? env.store.get<BankQuestion>("questions", id) : undefined;
    if (id && !cur) throw new HttpError(404, "Không tìm thấy câu hỏi.");
    const t = S.now();
    const item: BankQuestion = cur ? { ...q, id: cur.id, createdBy: cur.createdBy, createdAt: cur.createdAt, updatedAt: t, origin: cur.origin || q.origin, aiCheck: q.aiCheck || cur.aiCheck } : { ...q, id: "q_" + env.randomId(), createdBy: u.id, createdAt: t, updatedAt: t };
    env.store.put("questions", item);
    return { question: item };
  },

  /** Lưu nhiều câu (từ AI) vào ngân hàng. approveMatched: giáo viên đồng ý duyệt luôn câu hợp lệ và AI đối chiếu khớp */
  "admin.questions.saveMany": (env, r) => {
    const u = requireTeacher(env, r.token);
    const list: any[] = Array.isArray(r.questions) ? r.questions.slice(0, 100) : [];
    const t = S.now();
    const ids: string[] = [];
    let approved = 0;
    for (const raw of list) {
      const { q, errors } = parseQuestion({ ...raw, origin: raw.origin || "ai" });
      q.verified = !!r.approveMatched && !errors.length && q.aiCheck?.status === "match";
      if (q.verified) approved++;
      const item: BankQuestion = { ...q, id: "q_" + env.randomId(), createdBy: u.id, createdAt: t, updatedAt: t };
      env.store.put("questions", item);
      ids.push(item.id);
    }
    return { ids, approved };
  },

  /** Duyệt (xác thực) hoặc bỏ duyệt nhiều câu; chỉ câu hợp lệ và đủ đáp án mới duyệt được */
  "admin.questions.approve": (env, r) => {
    requireTeacher(env, r.token);
    const ids: string[] = Array.isArray(r.ids) ? r.ids : [];
    const value = r.verified !== false;
    const done: string[] = [],
      skipped: string[] = [];
    for (const id of ids) {
      const q = env.store.get<BankQuestion>("questions", id);
      if (!q) continue;
      if (value && validateQuestion(q).length) {
        skipped.push(id);
        continue;
      }
      q.verified = value;
      q.updatedAt = S.now();
      env.store.put("questions", q);
      done.push(id);
    }
    return { done, skipped };
  },

  "admin.questions.delete": (env, r) => {
    requireTeacher(env, r.token);
    const used = env.store.all<Exam>("exams").filter((e) => e.items.some((it) => it.kind === "bank" && it.qid === r.id));
    if (used.length) throw new HttpError(409, `Câu hỏi đang được dùng trong ${used.length} đề (${used.map((e) => e.code).join(", ")}). Hãy gỡ khỏi đề trước khi xoá.`);
    env.store.del("questions", r.id);
    return { ok: true };
  },

  "admin.templates.list": (env, r) => {
    requireTeacher(env, r.token);
    return { templates: TEMPLATES.map((t) => ({ id: t.id, title: t.title, topic: t.topic, level: t.level, type: t.type })) };
  },

  "admin.preview": (env, r) => {
    requireTeacher(env, r.token);
    if (!r.item) throw new HttpError(400, "Thiếu câu hỏi cần xem.");
    return { question: S.resolveExamItems(env, [r.item])[0] };
  },

  // ---------- giáo viên: đề thi ----------
  "admin.exams.list": (env, r) => {
    requireTeacher(env, r.token);
    const atts = env.store.all<Attempt>("attempts");
    const users = env.store.all<User>("users");
    return {
      exams: env.store.all<Exam>("exams").map((e) => ({
        ...S.examSummary(env, e),
        pending: S.examProblems(env, e).length,
        attempts: atts.filter((a) => a.examId === e.id && a.status === "submitted").length,
        creatorRole: e.createdBy === "system" ? "system" : users.find((u) => u.id === e.createdBy)?.role || "?",
      })),
    };
  },

  "admin.exams.get": (env, r) => {
    requireTeacher(env, r.token);
    const e = env.store.get<Exam>("exams", r.id);
    if (!e) throw new HttpError(404, "Không tìm thấy đề.");
    const bank = e.items.filter((it) => it.kind === "bank").map((it) => env.store.get<BankQuestion>("questions", (it as { qid: string }).qid)).filter(Boolean);
    return { exam: e, summary: S.examSummary(env, e), problems: S.examProblems(env, e), bank };
  },

  "admin.exams.save": (env, r) => {
    const u = requireTeacher(env, r.token);
    const p = parseExam(env, r.exam || {});
    assertPublishable(env, p);
    const all = env.store.all<Exam>("exams");
    const id = str(r.exam?.id, 40);
    if (all.some((x) => x.code === p.code && x.id !== id)) throw new HttpError(409, "Mã đề đã tồn tại.");
    let exam: Exam;
    if (id) {
      const cur = all.find((x) => x.id === id);
      if (!cur) throw new HttpError(404, "Không tìm thấy đề.");
      exam = { ...cur, ...p };
    } else exam = { id: "e_" + env.randomId(), ...p, source: r.exam?.source === "pdf" || r.exam?.source === "ai" ? r.exam.source : "manual", createdBy: u.id, createdAt: S.now() };
    env.store.put("exams", exam);
    return { exam: S.examSummary(env, exam) };
  },

  "admin.exams.publish": (env, r) => {
    requireTeacher(env, r.token);
    const e = env.store.get<Exam>("exams", r.id);
    if (!e) throw new HttpError(404, "Không tìm thấy đề.");
    e.published = !!r.published;
    assertPublishable(env, e);
    env.store.put("exams", e);
    return { exam: S.examSummary(env, e) };
  },

  "admin.exams.delete": (env, r) => {
    requireTeacher(env, r.token);
    if (!env.store.get("exams", r.id)) throw new HttpError(404, "Không tìm thấy đề.");
    env.store.del("exams", r.id);
    for (const a of env.store.all<Assignment>("assignments")) if (a.examId === r.id) env.store.del("assignments", a.id);
    return { ok: true };
  },

  "admin.exams.auto": (env, r) => {
    requireTeacher(env, r.token);
    return { items: standardExamItems(Math.floor(Math.random() * 1e6) + 2000) };
  },


  /** Sinh thêm đề theo cấu trúc chuẩn với số thứ tự tăng dần: Đề 31, 32, ... */
  "admin.exams.generateNext": (env, r) => {
    const u = requireTeacher(env, r.token);
    const count = Math.min(10, Math.max(1, Math.round(Number(r.count) || 1)));
    const made = [];
    let n = S.nextExamNumber(env);
    const codes = new Set(env.store.all<Exam>("exams").map((e) => e.code));
    for (let k = 0; k < count; k++, n++) {
      const nn = String(n).padStart(2, "0");
      let code = `LT27-${nn}`;
      while (codes.has(code)) code += "B";
      codes.add(code);
      const exam: Exam = {
        id: "e_" + env.randomId(),
        code,
        title: `Đề số ${nn}`,
        description: "Đề do giáo viên sinh thêm theo cấu trúc đề thi tốt nghiệp THPT môn Toán 2026 (12 TN + 4 Đúng/Sai + 6 trả lời ngắn; 90 phút).",
        duration: 90,
        items: standardExamItems(Math.floor(Math.random() * 9e8) + 5000 + n),
        points: { ...DEFAULT_POINTS, tf: [...DEFAULT_POINTS.tf] },
        createdBy: u.id,
        source: "manual",
        number: n,
        color: (n - 1) % 30,
        guest: !!r.guest,
        published: r.published !== false,
        createdAt: S.now(),
      };
      env.store.put("exams", exam);
      made.push(S.examSummary(env, exam));
    }
    return { exams: made };
  },

  /** Nhập danh sách học sinh (từ tệp Excel/CSV mẫu): tự tạo lớp chưa có, tự sinh tên đăng nhập nếu bỏ trống */
  "admin.users.import": (env, r) => {
    const teacher = requireTeacher(env, r.token);
    const rows: any[] = Array.isArray(r.rows) ? r.rows.slice(0, 60) : [];
    const defPw = str(r.defaultPassword, 100) || "123456";
    if (defPw.length < 6) throw new HttpError(400, "Mật khẩu mặc định tối thiểu 6 ký tự.");
    const classes = env.store.all<ClassGroup>("classes");
    const results: { name: string; username: string; password: string; className: string; status: string }[] = [];
    for (const row of rows) {
      const name = str(row.name, 80).trim();
      const className = str(row.className, 40).trim();
      let pw = str(row.password, 100).trim() || defPw;
      if (!name) continue;
      let login = email(row.username);
      if (!login) {
        const base = (slug(className) ? slug(className) + "." : "") + slug(name);
        login = base.slice(0, 36) || "hs" + env.randomId().slice(0, 6);
        let k = 2;
        while (userByEmail(env, login)) login = base.slice(0, 34) + k++;
      }
      if (!isLoginId(login)) {
        results.push({ name, username: login, password: "", className, status: "Lỗi: tên đăng nhập không hợp lệ" });
        continue;
      }
      if (pw.length < 6) pw = defPw;
      if (userByEmail(env, login)) {
        results.push({ name, username: login, password: "", className, status: "Bỏ qua: đã có tài khoản" });
        continue;
      }
      let cls = className ? classes.find((c) => c.name.trim().toLowerCase() === className.toLowerCase()) : undefined;
      if (className && !cls) {
        cls = { id: "c_" + env.randomId(), name: className, code: classCode(env), teacherId: teacher.id, createdAt: S.now() };
        env.store.put("classes", cls);
        classes.push(cls);
      }
      const u: User = { id: "u_" + env.randomId(), name, email: login, role: "student", passwordHash: hashPassword(env, pw), classIds: cls ? [cls.id] : [], createdAt: S.now() };
      env.store.put("users", u, login);
      results.push({ name, username: login, password: pw, className, status: "Đã tạo" });
    }
    return { results };
  },

  /** Lưu một bộ đề mới từ danh sách câu (AI sinh / nhận dạng PDF): câu vào ngân hàng (chưa xác thực trừ khi GV duyệt) + đề chưa công khai */
  "admin.saveSet": (env, r) => {
    const u = requireTeacher(env, r.token);
    const list: any[] = Array.isArray(r.questions) ? r.questions : [];
    if (!list.length) throw new HttpError(400, "Bộ đề chưa có câu hỏi.");
    if (list.length > 100) throw new HttpError(400, "Tối đa 100 câu mỗi bộ đề.");
    const code = str(r.code, 40).trim() || "AI-" + env.randomId().slice(0, 6).toUpperCase();
    if (env.store.all<Exam>("exams").some((x) => x.code === code)) throw new HttpError(409, "Mã đề đã tồn tại.");
    const t = S.now();
    const ids: string[] = [];
    const warnings: string[] = [];
    list.forEach((raw, i) => {
      const { q, errors } = parseQuestion({ ...raw, origin: r.origin === "pdf" ? "pdf" : "ai" });
      q.verified = !!r.approveMatched && !errors.length && q.aiCheck?.status === "match";
      if (errors.length) {
        // vẫn lưu để giáo viên sửa, nhưng chắc chắn ở trạng thái chưa xác thực
        q.verified = false;
        warnings.push(`Câu ${i + 1}: ${errors.join(", ")}`);
      }
      const item: BankQuestion = { ...q, id: "q_" + env.randomId(), createdBy: u.id, createdAt: t, updatedAt: t };
      env.store.put("questions", item);
      ids.push(item.id);
    });
    const exam: Exam = {
      id: "e_" + env.randomId(),
      code,
      title: str(r.title, 200).trim() || "Bộ đề mới",
      description: str(r.description, 2000),
      duration: Math.min(300, Math.max(5, Math.round(Number(r.duration) || 90))),
      items: ids.map((qid) => ({ kind: "bank", qid })),
      points: S.normalizePoints(r.points),
      source: r.origin === "pdf" ? "pdf" : "ai",
      createdBy: u.id,
      published: false,
      createdAt: t,
    };
    env.store.put("exams", exam);
    return { exam: S.examSummary(env, exam), questionIds: ids, warnings };
  },

  // ---------- giáo viên: chuyên đề ----------
  "admin.topics.list": (env, r) => {
    requireTeacher(env, r.token);
    return { topics: env.store.all<Topic>("topics").sort((a, b) => a.order - b.order) };
  },

  "admin.topics.save": (env, r) => {
    requireTeacher(env, r.token);
    const p = parseTopic(r.topic || {});
    const id = str(r.topic?.id, 40);
    const all = env.store.all<Topic>("topics");
    if (id) {
      const t = all.find((x) => x.id === id);
      if (!t) throw new HttpError(404, "Không tìm thấy chuyên đề.");
      const nt = { ...t, ...p };
      env.store.put("topics", nt);
      return { topic: nt };
    }
    const key = (str(r.topic?.key, 60).trim() || "cd-" + env.randomId().slice(0, 8)).replace(/[^a-z0-9-]/gi, "-").toLowerCase();
    if (all.some((t) => t.key === key)) throw new HttpError(409, "Khoá chuyên đề đã tồn tại.");
    const topic: Topic = { id: "t_" + env.randomId(), key, order: Math.max(0, ...all.map((t) => t.order)) + 1, ...p };
    env.store.put("topics", topic);
    return { topic };
  },

  "admin.topics.delete": (env, r) => {
    requireTeacher(env, r.token);
    env.store.del("topics", r.id);
    return { ok: true };
  },

  "admin.topics.reorder": (env, r) => {
    requireTeacher(env, r.token);
    (Array.isArray(r.ids) ? r.ids : []).forEach((id: string, i: number) => {
      const t = env.store.get<Topic>("topics", id);
      if (t && t.order !== i + 1) env.store.put("topics", { ...t, order: i + 1 });
    });
    return { ok: true };
  },

  // ---------- giáo viên: lớp, giao bài ----------
  "admin.classes.list": (env, r) => {
    requireTeacher(env, r.token);
    const users = env.store.all<User>("users");
    const asg = env.store.all<Assignment>("assignments");
    return { classes: env.store.all<ClassGroup>("classes").map((c) => ({ ...c, memberCount: users.filter((u) => u.classIds.includes(c.id)).length, assignmentCount: asg.filter((a) => a.classId === c.id).length })) };
  },

  "admin.classes.get": (env, r) => {
    requireTeacher(env, r.token);
    const c = env.store.get<ClassGroup>("classes", r.id);
    if (!c) throw new HttpError(404, "Không tìm thấy lớp.");
    const atts = env.store.all<Attempt>("attempts");
    return {
      class: c,
      members: env.store
        .all<User>("users")
        .filter((u) => u.classIds.includes(c.id))
        .map((u) => {
          const done = atts.filter((a) => a.userId === u.id && a.status === "submitted" && a.mode === "exam");
          return { id: u.id, name: u.name, email: u.email, exams: done.length, avg: done.length ? S.round2(done.reduce((s, a) => s + a.result!.score10, 0) / done.length) : null };
        }),
    };
  },

  "admin.classes.save": (env, r) => {
    const u = requireTeacher(env, r.token);
    const name = str(r.name, 100).trim();
    if (!name) throw new HttpError(400, "Vui lòng nhập tên lớp/nhóm.");
    const c: ClassGroup = { id: "c_" + env.randomId(), name, code: classCode(env), teacherId: u.id, createdAt: S.now() };
    env.store.put("classes", c);
    return { class: c };
  },

  "admin.classes.member": (env, r) => {
    requireTeacher(env, r.token);
    const c = env.store.get<ClassGroup>("classes", r.id);
    if (!c) throw new HttpError(404, "Không tìm thấy lớp.");
    const target = r.userId ? env.store.get<User>("users", r.userId) : userByEmail(env, email(r.email));
    if (!target) throw new HttpError(404, "Không tìm thấy tài khoản học sinh.");
    if (r.remove) target.classIds = target.classIds.filter((x) => x !== c.id);
    else {
      if (target.classIds.includes(c.id)) throw new HttpError(409, "Học sinh đã ở trong lớp.");
      target.classIds.push(c.id);
    }
    env.store.put("users", target, target.email);
    return { ok: true };
  },

  "admin.classes.delete": (env, r) => {
    requireTeacher(env, r.token);
    env.store.del("classes", r.id);
    for (const a of env.store.all<Assignment>("assignments")) if (a.classId === r.id) env.store.del("assignments", a.id);
    for (const u of env.store.all<User>("users"))
      if (u.classIds.includes(r.id)) {
        u.classIds = u.classIds.filter((x) => x !== r.id);
        env.store.put("users", u, u.email);
      }
    return { ok: true };
  },

  "admin.assignments.list": (env, r) => {
    requireTeacher(env, r.token);
    const users = env.store.all<User>("users"),
      atts = env.store.all<Attempt>("attempts"),
      classes = env.store.all<ClassGroup>("classes"),
      exams = env.store.all<Exam>("exams");
    return {
      assignments: env.store
        .all<Assignment>("assignments")
        .map((a) => {
          const members = users.filter((u) => u.classIds.includes(a.classId));
          const done = members.filter((u) => atts.some((x) => x.userId === u.id && x.examId === a.examId && x.status === "submitted"));
          return { ...a, className: classes.find((c) => c.id === a.classId)?.name || "", examTitle: exams.find((e) => e.id === a.examId)?.title || "(đã xoá)", members: members.length, done: done.length };
        })
        .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)),
    };
  },

  "admin.assignments.save": (env, r) => {
    const u = requireTeacher(env, r.token);
    const cls = env.store.get<ClassGroup>("classes", r.classId);
    const exam = env.store.get<Exam>("exams", r.examId);
    if (!cls) throw new HttpError(400, "Vui lòng chọn lớp/nhóm.");
    if (!exam) throw new HttpError(400, "Vui lòng chọn đề.");
    const p = S.examProblems(env, exam);
    if (p.length) throw new HttpError(422, "Đề còn câu chưa xác thực, chưa thể giao: " + p.slice(0, 3).join("; "));
    const due = str(r.dueAt, 40) ? new Date(str(r.dueAt, 40)) : null;
    if (due && isNaN(due.getTime())) throw new HttpError(400, "Hạn nộp không hợp lệ.");
    const a: Assignment = { id: "a_" + env.randomId(), classId: cls.id, examId: exam.id, title: str(r.title, 200).trim() || exam.title, dueAt: due?.toISOString(), createdBy: u.id, createdAt: S.now() };
    env.store.put("assignments", a);
    if (!exam.published) env.store.put("exams", { ...exam, published: true });
    return { assignment: a };
  },

  "admin.assignments.delete": (env, r) => {
    requireTeacher(env, r.token);
    env.store.del("assignments", r.id);
    return { ok: true };
  },

  "admin.reports": (env, r) => {
    requireTeacher(env, r.token);
    return { report: S.buildReport(env, { classId: str(r.classId, 40), examId: str(r.examId, 40), userId: str(r.userId, 40), mode: str(r.mode, 20) }) };
  },

  // ---------- giáo viên: tài khoản ----------
  "admin.users.list": (env, r) => {
    requireTeacher(env, r.token);
    return { users: env.store.all<User>("users").map(publicUser) };
  },

  "admin.users.save": (env, r) => {
    requireTeacher(env, r.token);
    const name = str(r.name, 80).trim(),
      e = email(r.email),
      pw = str(r.password, 200);
    if (name.length < 2) throw new HttpError(400, "Vui lòng nhập họ tên.");
    if (!isLoginId(e)) throw new HttpError(400, "Email/tên đăng nhập không hợp lệ (tên đăng nhập viết liền không dấu, 3–40 ký tự).");
    if (pw.length < 6) throw new HttpError(400, "Mật khẩu tối thiểu 6 ký tự.");
    if (userByEmail(env, e)) throw new HttpError(409, "Email/tên đăng nhập đã tồn tại.");
    const classId = str(r.classId, 40);
    const u: User = { id: "u_" + env.randomId(), name, email: e, role: r.role === "teacher" ? "teacher" : "student", passwordHash: hashPassword(env, pw), classIds: classId && env.store.get("classes", classId) ? [classId] : [], createdAt: S.now() };
    env.store.put("users", u, e);
    return { user: publicUser(u) };
  },

  "admin.users.resetPassword": (env, r) => {
    requireTeacher(env, r.token);
    const u = env.store.get<User>("users", r.id);
    if (!u) throw new HttpError(404, "Không tìm thấy tài khoản.");
    const pw = str(r.password, 200);
    if (pw.length < 6) throw new HttpError(400, "Mật khẩu mới tối thiểu 6 ký tự.");
    u.passwordHash = hashPassword(env, pw);
    env.store.put("users", u, u.email);
    return { ok: true };
  },

  // ---------- giáo viên: cài đặt AI ----------
  "admin.settings.get": (env, r) => {
    requireTeacher(env, r.token);
    const c = AI.aiConfig(env);
    let music: unknown = [];
    try {
      music = JSON.parse(env.prop("MUSIC_JSON") || "[]");
    } catch {
      music = [];
    }
    return { provider: c.provider, geminiKey: maskKey(c.geminiKey), geminiModel: c.geminiModel, openaiKey: maskKey(c.openaiKey), openaiModel: c.openaiModel, openaiBase: c.openaiBase, allowRegister: env.prop("ALLOW_REGISTER") !== "false", guestEnabled: env.prop("GUEST_ENABLED") !== "false", music, mailQuota: env.mailQuota ? env.mailQuota() : null };
  },

  "admin.settings.save": (env, r) => {
    requireTeacher(env, r.token);
    if (r.provider) env.setProp("AI_PROVIDER", r.provider === "openai" ? "openai" : "gemini");
    // khoá chỉ ghi, không bao giờ trả về nguyên văn
    if (typeof r.geminiKey === "string" && r.geminiKey.trim() && !r.geminiKey.includes("••")) env.setProp("GEMINI_API_KEY", r.geminiKey.trim());
    if (typeof r.openaiKey === "string" && r.openaiKey.trim() && !r.openaiKey.includes("••")) env.setProp("OPENAI_API_KEY", r.openaiKey.trim());
    if (typeof r.geminiModel === "string" && r.geminiModel.trim()) env.setProp("GEMINI_MODEL", r.geminiModel.trim());
    if (typeof r.openaiModel === "string") env.setProp("OPENAI_MODEL", r.openaiModel.trim());
    if (typeof r.openaiBase === "string" && r.openaiBase.trim()) env.setProp("OPENAI_BASE_URL", r.openaiBase.trim());
    if (typeof r.allowRegister === "boolean") env.setProp("ALLOW_REGISTER", r.allowRegister ? "true" : "false");
    if (typeof r.guestEnabled === "boolean") env.setProp("GUEST_ENABLED", r.guestEnabled ? "true" : "false");
    if (Array.isArray(r.music))
      env.setProp(
        "MUSIC_JSON",
        JSON.stringify(
          r.music
            .map((m: any) => ({ title: str(m?.title, 100).trim(), url: str(m?.url, 500).trim() }))
            .filter((m: { url: string }) => /^https:\/\//.test(m.url))
            .slice(0, 30),
        ),
      );
    return { ok: true };
  },

  // ---------- AI ----------
  "ai.ping": (env, r) => {
    requireTeacher(env, r.token);
    return AI.aiPing(env);
  },
  "ai.extract": (env, r) => {
    requireTeacher(env, r.token);
    return { questions: AI.aiExtract(env, fileArg(r), str(r.note, 200)) };
  },
  "ai.answerKey": (env, r) => {
    requireTeacher(env, r.token);
    return { answers: AI.aiAnswerKey(env, fileArg(r)) };
  },
  "ai.generate": (env, r) => {
    requireTeacher(env, r.token);
    const type: QType = TYPES.includes(r.type) ? r.type : "mcq";
    const level: Level = LEVELS.includes(r.level) ? r.level : "TH";
    const count = Math.min(5, Math.max(1, Math.round(Number(r.count) || 3)));
    return { questions: AI.aiGenerate(env, { topic: str(r.topic, 40) || "dao-ham", level, type, count, request: str(r.request, 1000) }) };
  },
  "ai.similar": (env, r) => {
    requireTeacher(env, r.token);
    return { questions: AI.aiSimilar(env, drafts(r.questions)) };
  },
  "ai.solutions": (env, r) => {
    requireTeacher(env, r.token);
    return { questions: AI.aiWriteSolutions(env, drafts(r.questions)) };
  },
  "ai.check": (env, r) => {
    requireTeacher(env, r.token);
    return AI.aiSolveCheck(env, drafts(r.questions));
  },
};

/** Lệnh không cần khoá ghi (chỉ đọc, hoặc chỉ ghi một dòng của chính người dùng) */
const NO_LOCK = new Set([
  "ping",
  "public.config",
  "guest.get",
  "guest.save",
  "auth.login",
  "auth.me",
  "exams.list",
  "exams.get",
  "attempts.list",
  "attempts.get",
  "attempts.save",
  "me.stats",
  "me.assignments",
  "topics.list",
  "topics.get",
  "admin.questions.list",
  "admin.questions.validate",
  "admin.templates.list",
  "admin.preview",
  "admin.exams.list",
  "admin.exams.get",
  "admin.exams.auto",
  "admin.classes.list",
  "admin.topics.list",
  "admin.classes.get",
  "admin.assignments.list",
  "admin.reports",
  "admin.users.list",
  "admin.settings.get",
  "ai.ping",
  "ai.extract",
  "ai.answerKey",
  "ai.generate",
  "ai.similar",
  "ai.check",
]);

export function needsLock(action: string) {
  return !NO_LOCK.has(action);
}

export function dispatch(env: Env, req: Req): { ok: true; data: unknown } | { ok: false; status: number; error: string } {
  try {
    const h = H[req?.action];
    if (!h) throw new HttpError(400, `Lệnh không hợp lệ: ${String(req?.action).slice(0, 40)}`);
    S.ensureSeed(env, (pw) => hashPassword(env, pw));
    return { ok: true, data: h(env, req) };
  } catch (e) {
    if (e instanceof HttpError) return { ok: false, status: e.status, error: e.message };
    return { ok: false, status: 500, error: "Lỗi máy chủ: " + ((e as Error)?.message || String(e)) };
  }
}

/** Khởi tạo lần đầu (gọi từ hàm setup của Apps Script hoặc máy chủ dev) */
export function setupInstance(env: Env): { setupCode: string } {
  S.ensureSeed(env, (pw) => hashPassword(env, pw));
  if (!env.prop("AUTH_SECRET")) env.setProp("AUTH_SECRET", env.randomId() + env.randomId() + env.randomId());
  let code = env.prop("SETUP_CODE");
  if (!code) {
    code = env.randomId().slice(0, 8).toUpperCase();
    env.setProp("SETUP_CODE", code);
  }
  return { setupCode: code };
}
