"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth, useToast } from "@/components/Providers";
import { api } from "@/lib/client";

export default function RegisterPage() {
  const router = useRouter();
  const { signIn } = useAuth();
  const toast = useToast();
  const [f, setF] = useState({ name: "", email: "", password: "", confirm: "", classCode: "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (f.password !== f.confirm) return setErr("Mật khẩu nhập lại không khớp.");
    setBusy(true);
    setErr("");
    try {
      const r = await api("auth.register", f);
      signIn(r.token, r.user);
      toast("Tạo tài khoản thành công!", "success");
      router.push("/");
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="page-enter mx-auto mt-6 max-w-md">
      <form onSubmit={submit} className="card p-6 sm:p-8">
        <h1 className="mb-1 text-2xl font-bold">Đăng ký học sinh</h1>
        <p className="mb-6 text-sm text-slate-500">Tài khoản giáo viên do quản trị viên cấp.</p>
        <label className="label">Họ và tên</label>
        <input className="input mb-3" value={f.name} onChange={set("name")} required autoComplete="name" />
        <label className="label">Email</label>
        <input className="input mb-3" type="email" value={f.email} onChange={set("email")} required autoComplete="email" />
        <label className="label">Mật khẩu (tối thiểu 6 ký tự)</label>
        <input className="input mb-3" type="password" value={f.password} onChange={set("password")} required minLength={6} autoComplete="new-password" />
        <label className="label">Nhập lại mật khẩu</label>
        <input className="input mb-3" type="password" value={f.confirm} onChange={set("confirm")} required autoComplete="new-password" />
        <label className="label">Mã lớp (không bắt buộc)</label>
        <input className="input mb-4 uppercase" value={f.classCode} onChange={set("classCode")} placeholder="VD: AB12CD" />
        {err && <p className="mb-3 rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-900/30 dark:text-rose-300">{err}</p>}
        <button className="btn-primary w-full py-3" disabled={busy}>
          {busy ? "Đang tạo tài khoản..." : "Đăng ký"}
        </button>
        <p className="mt-4 text-center text-sm text-slate-500">
          Đã có tài khoản?{" "}
          <Link href="/login" className="font-semibold text-brand-600">
            Đăng nhập
          </Link>
        </p>
      </form>
    </div>
  );
}
