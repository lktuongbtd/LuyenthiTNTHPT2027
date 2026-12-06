// Kiểu dữ liệu dùng chung cho toàn hệ thống

export type Role = "student" | "teacher";
export type Level = "NB" | "TH" | "VD" | "VDC";
export type QType = "mcq" | "tf" | "sa";

export const LEVEL_LABEL: Record<Level, string> = {
  NB: "Nhận biết",
  TH: "Thông hiểu",
  VD: "Vận dụng",
  VDC: "Vận dụng cao",
};

export const QTYPE_LABEL: Record<QType, string> = {
  mcq: "Trắc nghiệm nhiều phương án",
  tf: "Trắc nghiệm đúng/sai",
  sa: "Trả lời ngắn",
};

export interface TableData {
  head: string[];
  rows: string[][];
}

/** Một câu hỏi hoàn chỉnh (đã có đáp án và lời giải) */
export interface Question {
  type: QType;
  stem: string; // văn bản có công thức LaTeX trong $...$ hoặc $$...$$
  options?: string[]; // mcq: 4 phương án
  answer?: number; // mcq: chỉ số phương án đúng
  statements?: string[]; // tf: 4 mệnh đề a,b,c,d
  tfAnswers?: boolean[]; // tf: đúng/sai từng mệnh đề
  saAnswer?: number; // sa: đáp số
  saDecimals?: number; // sa: số chữ số thập phân cần làm tròn (0 = số nguyên)
  solution: string; // lời giải chi tiết
  figure?: string; // SVG
  solutionFigure?: string;
  table?: TableData;
  topic: string; // khoá chuyên đề
  level: Level;
  source: string; // "tpl:<id>:<seed>" hoặc "bank:<id>"
  verified: boolean;
}

/** Phiên bản đã ẩn đáp án gửi cho học sinh khi đang làm bài */
export type PublicQuestion = Omit<Question, "answer" | "tfAnswers" | "saAnswer" | "solution" | "solutionFigure">;

export type ExamItem =
  | { kind: "tpl"; tpl: string; seed: number }
  | { kind: "bank"; qid: string };

export interface PointsConfig {
  mcq: number; // điểm mỗi câu trắc nghiệm
  tf: number[]; // điểm theo số ý đúng 0..4
  sa: number; // điểm mỗi câu trả lời ngắn
}

export const DEFAULT_POINTS: PointsConfig = { mcq: 0.25, tf: [0, 0.1, 0.25, 0.5, 1], sa: 0.5 };

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
  passwordHash: string;
  classIds: string[];
  createdAt: string;
}

export type ExamSource = "system" | "manual" | "pdf" | "ai" | "variant";

export interface Exam {
  id: string;
  source?: ExamSource;
  code: string;
  title: string;
  description: string;
  duration: number; // phút
  items: ExamItem[];
  points: PointsConfig;
  parentId?: string; // đề gốc nếu là đề tương đương
  number?: number; // số thứ tự đề (Đề số 1, 2, ... 31, 32 ...)
  color?: number; // chỉ số bảng màu thẻ đề
  guest?: boolean; // cho phép luyện không cần đăng nhập
  createdBy: string; // user id hoặc "system"
  ownerOnly?: boolean; // đề tương đương do học sinh tạo: chỉ người tạo thấy
  published: boolean;
  createdAt: string;
}

export interface AICheck {
  status: "match" | "mismatch" | "unsolved" | "error";
  solverAnswer?: string;
  note?: string;
  at: string;
}

export interface BankQuestion extends Omit<Question, "source"> {
  id: string;
  origin?: "manual" | "ai" | "pdf";
  aiCheck?: AICheck;
  figureNote?: string; // mô tả hình trong đề gốc (khi chưa có SVG)
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface TopicExample {
  problem: string;
  solution: string;
}

export interface Topic {
  id: string;
  key: string; // dùng để liên kết với mẫu câu hỏi
  name: string;
  order: number;
  summary: string;
  keyPoints: string[];
  formulas: string[];
  examples: TopicExample[];
  levels: Level[]; // mức độ được bật để luyện tập (GV điều chỉnh)
}

/** Câu trong bài làm: mẫu tự sinh (dựng lại khi cần) hoặc bản chụp câu ngân hàng */
export type AttemptItem = { kind: "tpl"; tpl: string; seed: number } | { kind: "snap"; q: Question };

/** Thông tin gọn của từng câu để thống kê mà không cần dựng lại câu hỏi */
export interface QMeta {
  type: QType;
  topic: string;
  level: Level;
  source: string;
  stem: string;
}

export interface Attempt {
  id: string;
  userId: string;
  examId?: string;
  topicId?: string;
  assignmentId?: string;
  title: string;
  mode: "exam" | "practice";
  items: AttemptItem[];
  meta: QMeta[];
  points: PointsConfig;
  responses: Response[];
  flags: boolean[];
  startedAt: string;
  deadline: string;
  submittedAt?: string;
  status: "in_progress" | "submitted";
  result?: AttemptResult;
  // luyện tự do (không đăng nhập)
  guestKey?: string;
  guestName?: string;
  guestClass?: string;
  teacherEmail?: string;
  mailedAt?: string;
  mailError?: string;
}

export interface Response {
  mcq?: number | null;
  tf?: (boolean | null)[];
  sa?: string;
}

export interface QuestionResult {
  correct: boolean; // đúng hoàn toàn
  partial: number; // số ý đúng (tf) hoặc 0/1
  score: number;
  max: number;
  answered: boolean;
}

export interface AttemptResult {
  score: number;
  max: number;
  score10: number;
  correctCount: number;
  wrongCount: number;
  blankCount: number;
  durationSec: number;
  perQuestion: QuestionResult[];
}

export interface ClassGroup {
  id: string;
  name: string;
  code: string; // mã tham gia lớp
  teacherId: string;
  createdAt: string;
}

export interface Assignment {
  id: string;
  classId: string;
  examId: string;
  title: string;
  dueAt?: string;
  createdBy: string;
  createdAt: string;
}
