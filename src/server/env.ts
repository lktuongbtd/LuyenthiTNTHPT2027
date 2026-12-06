// Giao diện môi trường chạy: cùng một mã lõi chạy trên Google Apps Script (Sheets) và Node (máy chủ dev).
export type Coll = "users" | "exams" | "attempts" | "topics" | "questions" | "classes" | "assignments";

export interface Store {
  all<T = any>(coll: Coll): T[];
  get<T = any>(coll: Coll, id: string): T | undefined;
  /** tìm theo cột khoá phụ (attempts: userId, users: email) */
  findBy<T = any>(coll: Coll, key: string): T[];
  put(coll: Coll, obj: { id: string; [k: string]: any }, key?: string): void;
  del(coll: Coll, id: string): void;
}

export interface Env {
  store: Store;
  prop(name: string): string | null;
  setProp(name: string, value: string): void;
  hmacHex(key: string, msg: string): string;
  randomId(): string;
  /** HTTP POST JSON đồng bộ (UrlFetchApp trên Apps Script) */
  postJson(url: string, body: unknown, headers?: Record<string, string>): { status: number; text: string };
  cacheGetAll(keys: string[]): Record<string, string>;
  cachePutAll(map: Record<string, string>, ttlSec: number): void;
  /** gửi email (MailApp trên Apps Script); trả về số lượt gửi còn lại trong ngày nếu biết */
  sendMail?(to: string, subject: string, html: string): void;
  mailQuota?(): number;
  /** môi trường dev: tạo sẵn tài khoản demo */
  demo?: boolean;
  /** dev: thay AI thật bằng dữ liệu giả lập để kiểm thử */
  aiMock?: boolean;
}

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}
