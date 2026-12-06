import { Env, HttpError } from "./env";
import type { Role, User } from "../lib/types";

const TOKEN_DAYS = 7;

function secret(env: Env): string {
  let s = env.prop("AUTH_SECRET");
  if (!s) {
    s = env.randomId() + env.randomId() + env.randomId();
    env.setProp("AUTH_SECRET", s);
  }
  return s;
}

/** Mã phiên: uid|role|hết hạn + chữ ký HMAC-SHA256 */
export function signToken(env: Env, uid: string, role: Role): string {
  const payload = `${uid}|${role}|${Date.now() + TOKEN_DAYS * 86400000}`;
  return payload + "|" + env.hmacHex(secret(env), payload);
}

export function verifyToken(env: Env, token: unknown): { uid: string; role: Role } | null {
  if (typeof token !== "string") return null;
  const parts = token.split("|");
  if (parts.length !== 4) return null;
  const [uid, role, exp, sig] = parts;
  const payload = `${uid}|${role}|${exp}`;
  if (env.hmacHex(secret(env), payload) !== sig) return null;
  if (Number(exp) < Date.now()) return null;
  if (role !== "student" && role !== "teacher") return null;
  return { uid, role };
}

/** Băm mật khẩu: lặp HMAC-SHA256 nhiều vòng với muối ngẫu nhiên */
export function hashPassword(env: Env, password: string, salt = env.randomId()): string {
  let h = password;
  for (let i = 0; i < 800; i++) h = env.hmacHex(salt, h + "|" + password);
  return `h1$${salt}$${h}`;
}

export function checkPassword(env: Env, password: string, stored: string): boolean {
  const [ver, salt] = stored.split("$");
  if (ver !== "h1" || !salt) return false;
  return hashPassword(env, password, salt) === stored;
}

export function publicUser(u: User) {
  return { id: u.id, email: u.email, name: u.name, role: u.role, classIds: u.classIds, createdAt: u.createdAt };
}

export function requireAuth(env: Env, token: unknown): User {
  const s = verifyToken(env, token);
  if (!s) throw new HttpError(401, "Phiên đăng nhập đã hết hạn hoặc chưa đăng nhập. Vui lòng đăng nhập lại.");
  const u = env.store.get<User>("users", s.uid);
  if (!u) throw new HttpError(401, "Tài khoản không còn tồn tại.");
  return u;
}

export function requireTeacher(env: Env, token: unknown): User {
  const u = requireAuth(env, token);
  if (u.role !== "teacher") throw new HttpError(403, "Chức năng chỉ dành cho giáo viên/quản trị.");
  return u;
}
