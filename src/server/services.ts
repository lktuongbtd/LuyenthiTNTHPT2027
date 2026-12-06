// Nghiệp vụ dùng chung: dựng câu hỏi, bài làm, chấm điểm, thống kê, dữ liệu mẫu
import { Env, HttpError } from "./env";
import { generate, toPublic, emptyResponse, gradeAttempt, standardExamItems, TEMPLATES, maxPoints } from "../lib/math/engine";
import { makeRng } from "../lib/math/util";
import { SEED_EXAMS, SEED_TOPICS, EXAM_DESCRIPTION } from "../lib/seed-data";
import { DEFAULT_POINTS } from "../lib/types";
import type { Attempt, AttemptItem, BankQuestion, Exam, ExamItem, Level, PointsConfig, QMeta, Question, Topic, User } from "../lib/types";

export function now() {
  return new Date().toISOString();
}

// ---------------- dựng câu hỏi (có bộ nhớ đệm) ----------------
const memo: Record<string, Question> = {};

export function generateMany(env: Env, list: { tpl: string; seed: number }[]): Question[] {
  const keys = list.map((x) => `g2:${x.tpl}:${x.seed}`);
  const missing = keys.filter((k) => !memo[k]);
  if (missing.length) {
    let cached: Record<string, string> = {};
    try {
      cached = env.cacheGetAll(missing);
    } catch {
      cached = {};
    }
    const toPut: Record<string, string> = {};
    list.forEach((x, i) => {
      const k = keys[i];
      if (memo[k]) return;
      if (cached[k]) memo[k] = JSON.parse(cached[k]);
      else {
        memo[k] = generate(x.tpl, x.seed);
        const json = JSON.stringify(memo[k]);
        if (json.length < 95000) toPut[k] = json;
      }
    });
    if (Object.keys(toPut).length)
      try {
        env.cachePutAll(toPut, 21600);
      } catch {
        /* bộ nhớ đệm không bắt buộc */
      }
  }
  return keys.map((k) => memo[k]);
}

export function bankToQuestion(b: BankQuestion): Question {
  const { id, createdBy: _c, createdAt: _a, updatedAt: _u, origin: _o, aiCheck: _k, ...rest } = b;
  void [_c, _a, _u, _o, _k];
  return { ...rest, source: `bank:${id}` };
}

/** Chuyển câu trong đề thành câu trong bài làm (câu ngân hàng được chụp lại tại thời điểm làm) */
export function toAttemptItems(env: Env, items: ExamItem[]): AttemptItem[] {
  return items.map((it) => {
    if (it.kind === "tpl") return it;
    const b = env.store.get<BankQuestion>("questions", it.qid);
    if (!b) throw new HttpError(409, "Đề có câu hỏi ngân hàng đã bị xoá. Giáo viên cần cập nhật đề.");
    return { kind: "snap", q: bankToQuestion(b) };
  });
}

export function resolveAttemptItems(env: Env, items: AttemptItem[]): Question[] {
  const tpls = items.filter((x): x is { kind: "tpl"; tpl: string; seed: number } => x.kind === "tpl");
  const gen = generateMany(env, tpls);
  let k = 0;
  return items.map((x) => (x.kind === "tpl" ? gen[k++] : x.q));
}

export function resolveExamItems(env: Env, items: ExamItem[]): Question[] {
  return resolveAttemptItems(env, toAttemptItems(env, items));
}

function shortStem(s: string, n = 220) {
  if (s.length <= n) return s;
  let cut = s.slice(0, n);
  if ((cut.match(/\$/g) || []).length % 2) cut = cut.slice(0, cut.lastIndexOf("$"));
  return cut + "…";
}

export function metaOf(q: Question): QMeta {
  return { type: q.type, topic: q.topic, level: q.level, source: q.source, stem: shortStem(q.stem) };
}

// ---------------- đề ----------------
/** Các vấn đề khiến đề chưa thể công khai/giao/làm (câu chưa xác thực, câu bị xoá) */
export function examProblems(env: Env, e: Exam): string[] {
  const out: string[] = [];
  e.items.forEach((it, i) => {
    if (it.kind !== "bank") return;
    const q = env.store.get<BankQuestion>("questions", it.qid);
    if (!q) out.push(`Câu ${i + 1}: câu hỏi đã bị xoá`);
    else if (!q.verified) out.push(`Câu ${i + 1}: chưa được giáo viên xác thực`);
  });
  return out;
}

export function examSummary(env: Env, e: Exam) {
  const types = e.items.map((it) => (it.kind === "tpl" ? TEMPLATES.find((t) => t.id === it.tpl)?.type : env.store.get<BankQuestion>("questions", it.qid)?.type));
  return {
    id: e.id,
    code: e.code,
    title: e.title,
    description: e.description,
    duration: e.duration,
    questionCount: e.items.length,
    counts: { mcq: types.filter((t) => t === "mcq").length, tf: types.filter((t) => t === "tf").length, sa: types.filter((t) => t === "sa").length },
    parentId: e.parentId,
    createdBy: e.createdBy,
    ownerOnly: !!e.ownerOnly,
    published: e.published,
    source: e.source || "manual",
    number: e.number,
    color: e.color ?? (e.number ? (e.number - 1) % 30 : Math.abs([...e.id].reduce((a, c) => a * 31 + c.charCodeAt(0), 7)) % 30),
    guest: !!e.guest,
    createdAt: e.createdAt,
  };
}

export function canSeeExam(e: Exam, u: User | null): boolean {
  if (u?.role === "teacher") return true;
  if (e.ownerOnly) return !!u && e.createdBy === u.id;
  return e.published;
}

// ---------------- bài làm ----------------
export function finalizeIfExpired(env: Env, a: Attempt): Attempt {
  if (a.status === "in_progress" && Date.now() > new Date(a.deadline).getTime() + 5000) submitInPlace(env, a, new Date(a.deadline));
  return a;
}

function submitInPlace(env: Env, a: Attempt, at: Date) {
  const qs = resolveAttemptItems(env, a.items);
  a.status = "submitted";
  a.submittedAt = at.toISOString();
  a.result = gradeAttempt(qs, a.responses, a.points, a.startedAt, at);
  env.store.put("attempts", a, a.userId);
}

export function submitAttempt(env: Env, a: Attempt) {
  if (a.status === "submitted") return a;
  const n = new Date();
  submitInPlace(env, a, n.getTime() > new Date(a.deadline).getTime() ? new Date(a.deadline) : n);
  return a;
}

export function createAttempt(
  env: Env,
  u: User,
  spec: { title: string; mode: "exam" | "practice"; items: AttemptItem[]; points: PointsConfig; duration: number; examId?: string; topicId?: string; assignmentId?: string },
): Attempt {
  const qs = resolveAttemptItems(env, spec.items);
  const start = new Date();
  const a: Attempt = {
    id: "at_" + env.randomId(),
    userId: u.id,
    examId: spec.examId,
    topicId: spec.topicId,
    assignmentId: spec.assignmentId,
    title: spec.title,
    mode: spec.mode,
    items: spec.items,
    meta: qs.map(metaOf),
    points: spec.points,
    responses: qs.map(emptyResponse),
    flags: qs.map(() => false),
    startedAt: start.toISOString(),
    deadline: new Date(start.getTime() + spec.duration * 60000).toISOString(),
    status: "in_progress",
  };
  env.store.put("attempts", a, u.id);
  return a;
}

/** Khi đang làm: ẩn đáp án và lời giải */
export function attemptView(env: Env, a: Attempt) {
  const qs = resolveAttemptItems(env, a.items);
  const base = {
    id: a.id,
    title: a.title,
    mode: a.mode,
    examId: a.examId,
    topicId: a.topicId,
    status: a.status,
    startedAt: a.startedAt,
    deadline: a.deadline,
    submittedAt: a.submittedAt,
    responses: a.responses,
    flags: a.flags,
    points: a.points,
    serverNow: now(),
  };
  if (a.status === "in_progress") return { ...base, questions: qs.map(toPublic) };
  return { ...base, questions: qs, result: a.result };
}

export function practiceItems(env: Env, topicKey: string, levels: Level[], count: number, seed: number): AttemptItem[] {
  const r = makeRng(seed);
  const tpls = TEMPLATES.filter((t) => t.topic === topicKey && levels.includes(t.level));
  const bank = env.store.all<BankQuestion>("questions").filter((q) => q.topic === topicKey && q.verified && levels.includes(q.level));
  const pool: AttemptItem[] = [];
  for (const t of tpls) for (let i = 0; i < 3; i++) pool.push({ kind: "tpl", tpl: t.id, seed: r.int(1, 2_000_000_000) });
  for (const b of bank) pool.push({ kind: "snap", q: bankToQuestion(b) });
  if (!pool.length) throw new HttpError(404, "Chưa có câu hỏi cho chuyên đề/mức độ đã chọn. Giáo viên có thể bổ sung câu hỏi vào ngân hàng.");
  const chosen = r.shuffle(pool).slice(0, Math.min(count, pool.length));
  const typeOf = (x: AttemptItem) => (x.kind === "snap" ? x.q.type : TEMPLATES.find((t) => t.id === x.tpl)!.type);
  const order = { mcq: 0, tf: 1, sa: 2 };
  return chosen.sort((a, b) => order[typeOf(a)] - order[typeOf(b)]);
}

// ---------------- thống kê ----------------
export function topicName(env: Env, key: string, topics?: Topic[]): string {
  return (topics || env.store.all<Topic>("topics")).find((t) => t.key === key)?.name || key;
}

export function round2(x: number) {
  return Math.round(x * 100) / 100;
}

export function studentStats(env: Env, userId: string) {
  const topicsAll = env.store.all<Topic>("topics");
  const atts = env.store
    .findBy<Attempt>("attempts", userId)
    .filter((a) => a.status === "submitted" && a.result)
    .sort((a, b) => (a.submittedAt! < b.submittedAt! ? -1 : 1));
  const exams = atts.filter((a) => a.mode === "exam");
  const scores = exams.map((a) => a.result!.score10);
  const byTopic: Record<string, { total: number; correct: number; earned: number; max: number }> = {};
  const wrongMap: Record<string, { source: string; topic: string; count: number; lastAttemptId: string; index: number; stem: string }> = {};
  let totalQ = 0,
    totalCorrect = 0,
    totalTime = 0;
  for (const a of atts) {
    totalTime += a.result!.durationSec;
    a.meta.forEach((q, i) => {
      const r = a.result!.perQuestion[i];
      const t = (byTopic[q.topic] ||= { total: 0, correct: 0, earned: 0, max: 0 });
      t.total++;
      t.earned += r.score;
      t.max += r.max;
      totalQ++;
      if (r.correct) {
        t.correct++;
        totalCorrect++;
      } else {
        const key = q.source.split(":").slice(0, 2).join(":");
        const w = (wrongMap[key] ||= { source: key, topic: q.topic, count: 0, lastAttemptId: a.id, index: i, stem: q.stem });
        w.count++;
        w.lastAttemptId = a.id;
        w.index = i;
        w.stem = q.stem;
      }
    });
  }
  const topics = Object.entries(byTopic)
    .map(([key, v]) => ({ key, name: topicName(env, key, topicsAll), ...v, rate: v.max ? v.earned / v.max : 0 }))
    .sort((a, b) => a.rate - b.rate);
  const last = atts[atts.length - 1];
  return {
    attemptsCount: atts.length,
    examsCount: exams.length,
    practiceCount: atts.length - exams.length,
    avgScore: scores.length ? round2(scores.reduce((a, b) => a + b, 0) / scores.length) : null,
    bestScore: scores.length ? Math.max(...scores) : null,
    lastScore: last ? last.result!.score10 : null,
    lastTitle: last?.title || null,
    correctRate: totalQ ? totalCorrect / totalQ : null,
    avgTimeSec: atts.length ? Math.round(totalTime / atts.length) : null,
    progress: atts.map((a) => ({ id: a.id, title: a.title, mode: a.mode, at: a.submittedAt!, score10: a.result!.score10 })),
    topics,
    weakTopics: topics.filter((t) => t.total >= 2 && t.rate < 0.6).slice(0, 3),
    frequentWrong: Object.values(wrongMap)
      .sort((a, b) => b.count - a.count)
      .slice(0, 10)
      .map((w) => ({ ...w, topicName: topicName(env, w.topic, topicsAll) })),
  };
}

export function buildReport(env: Env, f: { classId?: string; examId?: string; userId?: string; mode?: string }) {
  const users = env.store.all<User>("users");
  const classes = env.store.all<{ id: string; name: string }>("classes");
  const topicsAll = env.store.all<Topic>("topics");
  const inClass = f.classId ? new Set(users.filter((u) => u.classIds.includes(f.classId!)).map((u) => u.id)) : null;
  const atts = env.store
    .all<Attempt>("attempts")
    .filter((a) => a.status === "submitted" && a.result && (!inClass || inClass.has(a.userId)) && (!f.examId || a.examId === f.examId) && (!f.userId || a.userId === f.userId) && (!f.mode || a.mode === f.mode));
  const U = (id: string) => users.find((u) => u.id === id);
  const classesOf = (id: string) => (U(id)?.classIds || []).map((c) => classes.find((x) => x.id === c)?.name).filter(Boolean).join(", ");
  const nameOf = (a: Attempt) => U(a.userId)?.name || (a.guestKey ? `${a.guestName || "Khách"} (luyện tự do)` : "(đã xoá)");
  const rows = atts
    .map((a) => ({
      attemptId: a.id,
      student: nameOf(a),
      email: U(a.userId)?.email || (a.guestKey ? "" : ""),
      classes: a.guestKey ? a.guestClass || "" : classesOf(a.userId),
      title: a.title,
      mode: a.mode,
      score10: a.result!.score10,
      score: a.result!.score,
      max: a.result!.max,
      correct: a.result!.correctCount,
      wrong: a.result!.wrongCount,
      blank: a.result!.blankCount,
      total: a.meta.length,
      durationMin: round2(a.result!.durationSec / 60),
      submittedAt: a.submittedAt!,
    }))
    .sort((a, b) => (a.submittedAt < b.submittedAt ? 1 : -1));
  const agg = (list: Attempt[]) => {
    const s = list.map((a) => a.result!.score10);
    const q = list.reduce((x, a) => x + a.meta.length, 0);
    const c = list.reduce((x, a) => x + a.result!.correctCount, 0);
    return { count: list.length, avg: s.length ? round2(s.reduce((x, y) => x + y, 0) / s.length) : 0, best: s.length ? Math.max(...s) : 0, worst: s.length ? Math.min(...s) : 0, correctRate: q ? round2(c / q) : 0 };
  };
  const group = (keyFn: (a: Attempt) => string) => {
    const m: Record<string, Attempt[]> = {};
    for (const a of atts) (m[keyFn(a)] ||= []).push(a);
    return Object.entries(m);
  };
  const byStudent = group((a) => (a.guestKey ? "guest:" + (a.guestName || "Khách") + "|" + (a.guestClass || "") : a.userId)).map(([id, list]) => ({ id, student: nameOf(list[0]), email: U(id)?.email || "", classes: list[0].guestKey ? list[0].guestClass || "" : classesOf(id), ...agg(list) }));
  const byExam = group((a) => a.examId || "practice:" + (a.topicId || "")).map(([id, list]) => ({ id, title: list[0].title, ...agg(list) }));
  const byClass = classes.filter((c) => !f.classId || c.id === f.classId).map((c) => ({ id: c.id, name: c.name, ...agg(atts.filter((a) => U(a.userId)?.classIds.includes(c.id))) }));
  const topicMap: Record<string, { total: number; correct: number; earned: number; max: number }> = {};
  const wrong: Record<string, { key: string; topic: string; stem: string; wrong: number; total: number }> = {};
  for (const a of atts)
    a.meta.forEach((q, i) => {
      const r = a.result!.perQuestion[i];
      const t = (topicMap[q.topic] ||= { total: 0, correct: 0, earned: 0, max: 0 });
      t.total++;
      t.earned += r.score;
      t.max += r.max;
      if (r.correct) t.correct++;
      const key = q.source.split(":").slice(0, 2).join(":");
      const w = (wrong[key] ||= { key, topic: q.topic, stem: q.stem, wrong: 0, total: 0 });
      w.total++;
      if (!r.correct) w.wrong++;
    });
  return {
    summary: agg(atts),
    rows,
    byStudent,
    byExam,
    byClass,
    byTopic: Object.entries(topicMap)
      .map(([key, v]) => ({ key, name: topicName(env, key, topicsAll), ...v, rate: v.max ? round2(v.earned / v.max) : 0 }))
      .sort((a, b) => a.rate - b.rate),
    frequentWrong: Object.values(wrong)
      .filter((w) => w.wrong > 0)
      .map((w) => ({ ...w, topicName: topicName(env, w.topic, topicsAll), wrongRate: round2(w.wrong / w.total) }))
      .sort((a, b) => b.wrong - a.wrong || b.wrongRate - a.wrongRate)
      .slice(0, 15),
  };
}

export function normalizePoints(p: Partial<PointsConfig> | undefined): PointsConfig {
  const tf = Array.isArray(p?.tf) && p!.tf.length === 5 && p!.tf.every((x) => typeof x === "number" && x >= 0) ? p!.tf.map(Number) : [...DEFAULT_POINTS.tf];
  const mcq = typeof p?.mcq === "number" && p.mcq >= 0 ? p.mcq : DEFAULT_POINTS.mcq;
  const sa = typeof p?.sa === "number" && p.sa >= 0 ? p.sa : DEFAULT_POINTS.sa;
  return { mcq, tf, sa };
}

export function examMaxPoints(questions: Question[], p: PointsConfig) {
  return round2(questions.reduce((s, q) => s + maxPoints(q, p), 0));
}

// ---------------- dữ liệu mẫu & nâng cấp dữ liệu ----------------
export const SEED_VERSION = "3";

function systemExam(e: (typeof SEED_EXAMS)[number], t: string): Exam {
  return {
    id: "e_" + e.code.toLowerCase().replace(/[^a-z0-9]/g, ""),
    code: e.code,
    title: e.title,
    description: EXAM_DESCRIPTION,
    duration: 90,
    items: standardExamItems(e.seed),
    points: { ...DEFAULT_POINTS, tf: [...DEFAULT_POINTS.tf] },
    createdBy: "system",
    source: "system",
    number: e.number,
    color: (e.number - 1) % 30,
    guest: true,
    published: true,
    createdAt: t,
  };
}

/** Tạo dữ liệu mẫu lần đầu và nâng cấp dữ liệu cũ (bổ sung đủ 30 đề, màu, số thứ tự). Chỉ chạy khi SEED_VERSION thay đổi. */
export function ensureSeed(env: Env, hash: (pw: string) => string) {
  if (env.prop("SEED_VERSION") === SEED_VERSION && env.store.all("topics").length) return;
  const t = now();
  const topics = env.store.all<Topic>("topics");
  for (const tp of SEED_TOPICS) if (!topics.some((x) => x.key === tp.key)) env.store.put("topics", { ...tp, id: "t_" + tp.key });
  const exams = env.store.all<Exam>("exams");
  for (const e of SEED_EXAMS) {
    const fresh = systemExam(e, t);
    const cur = exams.find((x) => x.id === fresh.id);
    if (!cur) env.store.put("exams", fresh);
    else if (cur.createdBy === "system") env.store.put("exams", { ...cur, title: fresh.title, description: EXAM_DESCRIPTION, number: e.number, color: fresh.color, guest: cur.guest ?? true });
  }
  if (env.demo && !env.store.get("users", "u_demo_gv")) {
    const cls = { id: "c_demo", name: "12A1 (lớp mẫu)", code: "DEMO12", teacherId: "u_demo_gv", createdAt: t };
    env.store.put("classes", cls);
    env.store.put("users", { id: "u_demo_gv", email: "giaovien@demo.vn", name: "Giáo viên Demo", role: "teacher", passwordHash: hash("giaovien123"), classIds: [], createdAt: t }, "giaovien@demo.vn");
    env.store.put("users", { id: "u_demo_hs", email: "hocsinh@demo.vn", name: "Học sinh Demo", role: "student", passwordHash: hash("hocsinh123"), classIds: [cls.id], createdAt: t }, "hocsinh@demo.vn");
  }
  env.setProp("SEED_VERSION", SEED_VERSION);
}

/** Số thứ tự đề tiếp theo (Đề 31, 32, ...) */
export function nextExamNumber(env: Env): number {
  return Math.max(0, ...env.store.all<Exam>("exams").map((e) => e.number || 0)) + 1;
}
