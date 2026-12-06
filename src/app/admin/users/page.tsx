"use client";
import { useCallback, useEffect, useState } from "react";
import { api, fmtDate } from "@/lib/client";
import { PageHeader, Spinner, Modal } from "@/components/ui";
import { useToast } from "@/components/Providers";
import { ImportStudents } from "@/components/ImportStudents";

interface U {
  id: string;
  name: string;
  email: string;
  role: string;
  createdAt: string;
  classIds: string[];
}

export default function UsersAdmin() {
  const toast = useToast();
  const [users, setUsers] = useState<U[] | null>(null);
  const [classes, setClasses] = useState<{ id: string; name: string }[]>([]);
  const [f, setF] = useState({ name: "", email: "", password: "", role: "student", classId: "" });
  const [q, setQ] = useState("");
  const [reset, setReset] = useState<{ id: string; name: string; password: string } | null>(null);
  const load = useCallback(() => {
    api<{ users: U[] }>("admin.users.list").then((r) => setUsers(r.users)).catch((e) => toast(e.message, "error"));
    api<{ classes: { id: string; name: string }[] }>("admin.classes.list").then((r) => setClasses(r.classes));
  }, [toast]);
  useEffect(load, [load]);
  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api("admin.users.save", f);
      toast("Đã tạo tài khoản.", "success");
      setF({ name: "", email: "", password: "", role: "student", classId: "" });
      load();
    } catch (er) {
      toast((er as Error).message, "error");
    }
  };
  const doReset = async () => {
    if (!reset) return;
    try {
      await api("admin.users.resetPassword", { id: reset.id, password: reset.password });
      toast(`Đã đặt lại mật khẩu cho ${reset.name}.`, "success");
      setReset(null);
    } catch (er) {
      toast((er as Error).message, "error");
    }
  };
  const cname = (id: string) => classes.find((c) => c.id === id)?.name || "";
  return (
    <div className="page-enter">
      <PageHeader title="Tài khoản" subtitle="Nhập cả lớp từ file Excel mẫu, hoặc cấp từng tài khoản. Học sinh đăng nhập bằng tên đăng nhập hoặc email." />
      <div className="grid gap-6 lg:grid-cols-[380px_1fr]">
        <div className="space-y-6 lg:self-start">
        <ImportStudents onDone={load} />
        <form onSubmit={create} className="card space-y-3 p-5">
          <div className="font-semibold">Tạo tài khoản</div>
          <input className="input" placeholder="Họ và tên" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required />
          <input className="input" type="text" placeholder="Email hoặc tên đăng nhập" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required />
          <input className="input" type="text" placeholder="Mật khẩu ban đầu (≥ 6 ký tự)" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} required minLength={6} autoComplete="new-password" />
          <select className="input" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}>
            <option value="student">Học sinh</option>
            <option value="teacher">Giáo viên / Quản trị</option>
          </select>
          {f.role === "student" && (
            <select className="input" value={f.classId} onChange={(e) => setF({ ...f, classId: e.target.value })}>
              <option value="">— Không xếp lớp —</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
          <button className="btn-primary w-full">Tạo tài khoản</button>
        </form>
        </div>
        <div>
          <input className="input mb-3" placeholder="🔍 Tìm theo tên hoặc email" value={q} onChange={(e) => setQ(e.target.value)} />
          {!users ? (
            <Spinner />
          ) : (
            <div className="card divide-y divide-slate-100 dark:divide-slate-800">
              {users
                .filter((u) => !q || (u.name + u.email).toLowerCase().includes(q.toLowerCase()))
                .map((u) => (
                  <div key={u.id} className="flex items-center gap-3 p-4 text-sm">
                    <div className="min-w-0 flex-1">
                      <div className="font-medium">{u.name}</div>
                      <div className="text-xs text-slate-500">
                        {u.email} · {u.classIds.map(cname).filter(Boolean).join(", ") || "chưa có lớp"} · tạo {fmtDate(u.createdAt)}
                      </div>
                    </div>
                    <span className={`chip ${u.role === "teacher" ? "bg-violet-100 text-violet-700" : "bg-brand-50 text-brand-700"}`}>{u.role === "teacher" ? "Giáo viên" : "Học sinh"}</span>
                    <button className="btn-ghost px-2 py-1 text-xs" onClick={() => setReset({ id: u.id, name: u.name, password: "" })}>
                      Đặt lại mật khẩu
                    </button>
                  </div>
                ))}
            </div>
          )}
        </div>
      </div>
      <Modal open={!!reset} onClose={() => setReset(null)} title={`Đặt lại mật khẩu: ${reset?.name}`} footer={<><button className="btn-ghost" onClick={() => setReset(null)}>Huỷ</button><button className="btn-primary" onClick={doReset}>Lưu mật khẩu mới</button></>}>
        <input className="input" type="text" placeholder="Mật khẩu mới (≥ 6 ký tự)" value={reset?.password || ""} onChange={(e) => reset && setReset({ ...reset, password: e.target.value })} autoComplete="new-password" />
        <p className="mt-2 text-xs text-slate-500">Hãy báo mật khẩu mới cho người dùng và nhắc họ đổi lại ở trang Tài khoản.</p>
      </Modal>
    </div>
  );
}
