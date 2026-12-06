"use client";
// Lưu bài luyện tự do (không đăng nhập) ngay trên trình duyệt của học sinh
export interface GuestItem {
  id: string;
  key: string;
  examId: string;
  title: string;
  color?: number;
  startedAt: string;
  score10?: number;
  submittedAt?: string;
}
export interface GuestProfile {
  name: string;
  className: string;
  teacherEmail: string;
}
const LIST = "ltt-guest-list";
const PROF = "ltt-guest-profile";

function read<T>(k: string, d: T): T {
  try {
    return JSON.parse(localStorage.getItem(k) || "null") ?? d;
  } catch {
    return d;
  }
}
function write(k: string, v: unknown) {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {}
}
export const guestList = () => read<GuestItem[]>(LIST, []);
export function addGuest(it: GuestItem) {
  write(LIST, [it, ...guestList().filter((x) => x.id !== it.id)].slice(0, 100));
}
export function updateGuest(id: string, patch: Partial<GuestItem>) {
  write(
    LIST,
    guestList().map((x) => (x.id === id ? { ...x, ...patch } : x)),
  );
}
export const guestKey = (id: string) => guestList().find((x) => x.id === id)?.key || "";
export const guestProfile = () => read<GuestProfile>(PROF, { name: "", className: "", teacherEmail: "" });
export const saveGuestProfile = (p: GuestProfile) => write(PROF, p);
export const siteUrl = () => (typeof window !== "undefined" ? window.location.origin + (process.env.NEXT_PUBLIC_BASE_PATH || "") + "/" : "");
