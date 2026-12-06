"use client";
// Gọi máy chủ Google Apps Script (hoặc máy chủ dev) bằng một điểm cuối duy nhất: POST { action, token, ... }
// Dùng Content-Type text/plain để trình duyệt không gửi yêu cầu preflight (Apps Script không hỗ trợ OPTIONS).

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const KEY_URL = "ltt-api-url";
const KEY_TOKEN = "ltt-token";

function ls(): Storage | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

// Địa chỉ máy chủ lấy theo thứ tự: (1) giáo viên tự nhập trên trình duyệt này, (2) tệp config.json đặt cùng web
// (sửa trực tiếp trên GitHub, mọi máy dùng chung, không phải nhập lại), (3) biến NEXT_PUBLIC_API_URL khi build.
let runtimeUrl = "";
let configPromise: Promise<string> | null = null;

export function loadConfig(): Promise<string> {
  if (configPromise) return configPromise;
  configPromise = (async () => {
    try {
      const base = process.env.NEXT_PUBLIC_BASE_PATH || "";
      const r = await fetch(`${base}/config.json?v=${Date.now()}`, { cache: "no-store" });
      if (r.ok) {
        const c = await r.json();
        if (typeof c?.apiUrl === "string" && /^https?:\/\//.test(c.apiUrl.trim())) runtimeUrl = c.apiUrl.trim();
      }
    } catch {
      /* không có tệp cấu hình */
    }
    return runtimeUrl;
  })();
  return configPromise;
}

export function getApiUrl(): string {
  return (ls()?.getItem(KEY_URL) || runtimeUrl || process.env.NEXT_PUBLIC_API_URL || "").trim();
}

export function sharedApiUrl(): string {
  return (runtimeUrl || process.env.NEXT_PUBLIC_API_URL || "").trim();
}
export function setApiUrl(u: string) {
  const s = ls();
  if (!s) return;
  if (u.trim()) s.setItem(KEY_URL, u.trim());
  else s.removeItem(KEY_URL);
}
export function getToken(): string {
  return ls()?.getItem(KEY_TOKEN) || "";
}
export function setToken(t: string) {
  const s = ls();
  if (!s) return;
  if (t) s.setItem(KEY_TOKEN, t);
  else s.removeItem(KEY_TOKEN);
}

export async function rawCall<T = any>(url: string, payload: Record<string, unknown>, timeoutMs = 300000): Promise<T> {
  if (!url) throw new ApiError(0, "Chưa cấu hình địa chỉ máy chủ (Apps Script). Vào trang Cài đặt máy chủ để nhập.");
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetch(url, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(payload), redirect: "follow", signal: ctrl.signal });
  } catch (e) {
    throw new ApiError(0, (e as Error).name === "AbortError" ? "Máy chủ phản hồi quá lâu. Vui lòng thử lại." : "Không kết nối được máy chủ. Kiểm tra mạng hoặc địa chỉ Apps Script.");
  } finally {
    clearTimeout(timer);
  }
  let data: any;
  try {
    data = await res.json();
  } catch {
    throw new ApiError(res.status, "Máy chủ trả về dữ liệu không hợp lệ. Kiểm tra lại địa chỉ Apps Script và quyền truy cập “Bất kỳ ai”.");
  }
  if (!data || data.ok !== true) throw new ApiError(data?.status || res.status, data?.error || `Lỗi ${res.status}`);
  return data.data as T;
}

export async function api<T = any>(action: string, body: Record<string, unknown> = {}, opts: { timeoutMs?: number } = {}): Promise<T> {
  await loadConfig();
  try {
    return await rawCall<T>(getApiUrl(), { action, token: getToken() || undefined, ...body }, opts.timeoutMs);
  } catch (e) {
    if (e instanceof ApiError && e.status === 401 && getToken()) {
      setToken("");
      if (typeof window !== "undefined") window.dispatchEvent(new Event("ltt-logout"));
    }
    throw e;
  }
}

export function fmtDuration(sec: number): string {
  const h = Math.floor(sec / 3600),
    m = Math.floor((sec % 3600) / 60),
    s = sec % 60;
  return h ? `${h} giờ ${m} phút` : m ? `${m} phút ${s} giây` : `${s} giây`;
}

export function fmtDate(iso?: string | null): string {
  if (!iso) return "";
  return new Date(iso).toLocaleString("vi-VN", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit", year: "numeric" });
}

export function fmtScore(x: number | null | undefined): string {
  if (x === null || x === undefined) return "—";
  return (Math.round(x * 100) / 100).toString().replace(".", ",");
}

/** Tải tệp CSV (UTF-8 có BOM để Excel đọc đúng tiếng Việt) */
export function downloadCsv(filename: string, head: string[], rows: (string | number)[][]) {
  const esc = (v: string | number) => {
    const s = String(v ?? "");
    return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const csv = "﻿" + [head, ...rows].map((r) => r.map(esc).join(",")).join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function fileToBase64(f: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1] || "");
    r.onerror = () => reject(new Error("Không đọc được tệp."));
    r.readAsDataURL(f);
  });
}
