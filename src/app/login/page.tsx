"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useAuth, useToast } from "@/components/Providers";
import { api } from "@/lib/client";

function LoginForm() {
  const router = useRouter();
  const sp = useSearchParams();
  const { signIn } = useAuth();
  const toast = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    try {
      const r = await api("auth.login", { email, password });
      signIn(r.token, r.user);
      toast("Đăng nhập thành công!", "success");
      const next = sp.get("next");
      router.push(next && next.startsWith("/") ? next : r.user.role === "teacher" ? "/admin" : "/");
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page-enter mx-auto mt-6 max-w-md">
      <form onSubmit={submit} className="card p-6 sm:p-8">
        <h1 className="mb-1 text-2xl font-bold">Đăng nhập</h1>
        <p className="mb-6 text-sm text-slate-500">Tiếp tục hành trình luyện thi của bạn.</p>
        <label className="label" htmlFor="email">
          Email hoặc tên đăng nhập
        </label>
        <input id="email" type="text" autoComplete="username" placeholder="VD: 12a1.nguyenvanan hoặc email" className="input mb-4" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <label className="label" htmlFor="password">
          Mật khẩu
        </label>
        <input id="password" type="password" autoComplete="current-password" className="input mb-4" value={password} onChange={(e) => setPassword(e.target.value)} required />
        {err && <p className="mb-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-900/30 dark:text-rose-300">{err}</p>}
        <button className="btn-primary w-full py-3" disabled={busy}>
          {busy ? "Đang đăng nhập..." : "Đăng nhập"}
        </button>
        <p className="mt-4 text-center text-sm text-slate-500">
          Chưa có tài khoản?{" "}
          <Link href="/register" className="font-semibold text-brand-600">
            Đăng ký
          </Link>
        </p>
        <p className="mt-6 text-center text-xs text-slate-500">
          Lần đầu triển khai?{" "}
          <Link href="/setup" className="font-semibold text-brand-600">
            Cài đặt máy chủ & tạo tài khoản quản trị
          </Link>
        </p>
      </form>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
