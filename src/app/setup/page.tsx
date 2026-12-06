"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getApiUrl, setApiUrl, rawCall, api, loadConfig, sharedApiUrl } from "@/lib/client";
import { PageHeader } from "@/components/ui";
import { useAuth, useToast } from "@/components/Providers";

export default function SetupPage() {
  const toast = useToast();
  const router = useRouter();
  const { signIn, user } = useAuth();
  const [url, setUrl] = useState("");
  const [state, setState] = useState<{ ok: boolean; version?: string; hasTeacher?: boolean; error?: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [f, setF] = useState({ setupCode: "", name: "", email: "", password: "" });
  const [builtIn, setBuiltIn] = useState("");

  useEffect(() => {
    loadConfig().then(() => {
      setUrl(getApiUrl());
      setBuiltIn(sharedApiUrl());
    });
  }, []);

  const test = async (u = url) => {
    setBusy(true);
    setState(null);
    try {
      const r = await rawCall<{ version: string; hasTeacher: boolean }>(u.trim(), { action: "ping" }, 60000);
      setState({ ok: true, version: r.version, hasTeacher: r.hasTeacher });
      return true;
    } catch (e) {
      setState({ ok: false, error: (e as Error).message });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const saveUrl = async () => {
    if (!/^https?:\/\//.test(url.trim())) return toast("Địa chỉ phải bắt đầu bằng https://", "error");
    if (await test()) {
      setApiUrl(url.trim() === builtIn ? "" : url);
      toast("Đã lưu địa chỉ máy chủ trên trình duyệt này.", "success");
    }
  };

  const bootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await api("auth.bootstrap", f);
      signIn(r.token, r.user);
      toast("Đã tạo tài khoản quản trị.", "success");
      router.push("/admin/settings");
    } catch (er) {
      toast((er as Error).message, "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page-enter mx-auto max-w-2xl">
      <PageHeader title="Cài đặt máy chủ" subtitle="Kết nối web (GitHub Pages) với máy chủ Google Apps Script và tạo tài khoản quản trị đầu tiên." />
      <div className="card space-y-3 p-5">
        <div className="font-semibold">1. Địa chỉ Web App của Apps Script</div>
        <input className="input font-mono text-xs" placeholder="https://script.google.com/macros/s/.../exec" value={url} onChange={(e) => setUrl(e.target.value)} />
        <p className="text-xs text-slate-500">
          {builtIn
            ? "Web đã có địa chỉ máy chủ dùng chung (tệp public/config.json). Học sinh và giáo viên không cần nhập gì; chỉ nhập ở đây nếu muốn thử máy chủ khác trên trình duyệt này."
            : "Địa chỉ nhập ở đây chỉ lưu trên trình duyệt này. Để MỌI máy dùng chung, không phải nhập lại: mở repo trên GitHub → tệp public/config.json → bấm ✏️ → dán địa chỉ vào \"apiUrl\" → Commit (web tự cập nhật sau 1–2 phút)."}
        </p>
        <div className="flex flex-wrap gap-2">
          <button className="btn-primary" disabled={busy} onClick={saveUrl}>
            Kiểm tra & lưu
          </button>
          {builtIn && (
            <button
              className="btn-ghost"
              onClick={() => {
                setApiUrl("");
                setUrl(builtIn);
                test(builtIn);
              }}
            >
              Dùng địa chỉ mặc định
            </button>
          )}
        </div>
        {state && (
          <div className={`rounded-xl p-3 text-sm ${state.ok ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-900/20 dark:text-emerald-200" : "bg-rose-50 text-rose-700 dark:bg-rose-900/30 dark:text-rose-300"}`}>
            {state.ok ? `✓ Kết nối thành công (phiên bản máy chủ ${state.version}). ${state.hasTeacher ? "Hệ thống đã có tài khoản giáo viên." : "Chưa có tài khoản quản trị — tạo ở bước 2."}` : `✗ ${state.error}`}
          </div>
        )}
      </div>

      {state?.ok && !state.hasTeacher && (
        <form onSubmit={bootstrap} className="card mt-4 space-y-3 p-5">
          <div className="font-semibold">2. Tạo tài khoản quản trị đầu tiên</div>
          <p className="text-xs text-slate-500">
            Mã thiết lập hiện trong <b>Nhật ký thực thi</b> sau khi chạy hàm <code>setup</code> trong trình soạn thảo Apps Script (chỉ người triển khai biết).
          </p>
          <input className="input font-mono uppercase" placeholder="Mã thiết lập" value={f.setupCode} onChange={(e) => setF({ ...f, setupCode: e.target.value })} required />
          <input className="input" placeholder="Họ và tên" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required />
          <input className="input" type="email" placeholder="Email đăng nhập" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required />
          <input className="input" type="password" placeholder="Mật khẩu (tối thiểu 8 ký tự)" minLength={8} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required autoComplete="new-password" />
          <button className="btn-primary" disabled={busy}>
            Tạo tài khoản quản trị
          </button>
        </form>
      )}

      {state?.ok && state.hasTeacher && (
        <div className="card mt-4 p-5 text-sm">
          {user ? (
            <Link href="/" className="btn-primary">
              Về trang chủ
            </Link>
          ) : (
            <Link href="/login" className="btn-primary">
              Đăng nhập
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
