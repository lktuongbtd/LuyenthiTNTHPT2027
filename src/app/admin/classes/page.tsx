"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api, fmtDate, fmtScore } from "@/lib/client";
import { PageHeader, Spinner, Modal } from "@/components/ui";
import { useToast } from "@/components/Providers";

interface Cls {
  id: string;
  name: string;
  code: string;
  memberCount: number;
  assignmentCount: number;
}
interface Asg {
  id: string;
  title: string;
  className: string;
  examTitle: string;
  dueAt?: string;
  members: number;
  done: number;
  createdAt: string;
}

export default function ClassesAdmin() {
  const toast = useToast();
  const [classes, setClasses] = useState<Cls[] | null>(null);
  const [asg, setAsg] = useState<Asg[]>([]);
  const [exams, setExams] = useState<{ id: string; code: string; title: string; ownerOnly: boolean; pending: number }[]>([]);
  const [name, setName] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const [members, setMembers] = useState<{ id: string; name: string; email: string; exams: number; avg: number | null }[]>([]);
  const [addEmail, setAddEmail] = useState("");
  const [a, setA] = useState({ classId: "", examId: "", title: "", dueAt: "" });
  const [del, setDel] = useState<Cls | null>(null);

  const load = useCallback(() => {
    api<{ classes: Cls[] }>("admin.classes.list").then((r) => setClasses(r.classes)).catch((e) => toast(e.message, "error"));
    api<{ assignments: Asg[] }>("admin.assignments.list").then((r) => setAsg(r.assignments));
  }, [toast]);
  useEffect(() => {
    load();
    api<{ exams: { id: string; code: string; title: string; ownerOnly: boolean; pending: number }[] }>("admin.exams.list").then((r) => setExams(r.exams.filter((e) => !e.ownerOnly && !e.pending)));
  }, [load]);

  const loadMembers = useCallback((id: string) => api("admin.classes.get", { id }).then((r) => setMembers(r.members)), []);
  useEffect(() => {
    if (open) loadMembers(open);
  }, [open, loadMembers]);

  const create = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const r = await api("admin.classes.save", { name });
      toast(`Đã tạo lớp. Mã tham gia: ${r.class.code}`, "success");
      setName("");
      load();
    } catch (er) {
      toast((er as Error).message, "error");
    }
  };
  const addMember = async (id: string) => {
    try {
      await api("admin.classes.member", { id, email: addEmail });
      toast("Đã thêm học sinh vào lớp.", "success");
      setAddEmail("");
      loadMembers(id);
      load();
    } catch (er) {
      toast((er as Error).message, "error");
    }
  };
  const removeMember = async (cid: string, uid: string) => {
    await api("admin.classes.member", { id: cid, userId: uid, remove: true }).catch((e) => toast(e.message, "error"));
    loadMembers(cid);
    load();
  };
  const assign = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api("admin.assignments.save", { ...a, dueAt: a.dueAt ? new Date(a.dueAt).toISOString() : "" });
      toast("Đã giao bài cho lớp.", "success");
      setA({ classId: "", examId: "", title: "", dueAt: "" });
      load();
    } catch (er) {
      toast((er as Error).message, "error");
    }
  };
  const removeAsg = async (id: string) => {
    await api("admin.assignments.delete", { id }).catch((e) => toast(e.message, "error"));
    load();
  };
  const removeClass = async () => {
    if (!del) return;
    await api("admin.classes.delete", { id: del.id })
      .then(() => toast("Đã xoá lớp.", "success"))
      .catch((e) => toast(e.message, "error"));
    setDel(null);
    setOpen(null);
    load();
  };

  return (
    <div className="page-enter">
      <PageHeader title="Lớp/nhóm & giao bài" subtitle="Học sinh tham gia lớp bằng mã lớp (ở trang Tài khoản) hoặc được giáo viên thêm theo email." />
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <form onSubmit={create} className="card flex gap-2 p-4">
            <input className="input" placeholder="Tên lớp/nhóm mới, VD: 12A2" value={name} onChange={(e) => setName(e.target.value)} required />
            <button className="btn-primary shrink-0">Tạo lớp</button>
          </form>
          {!classes ? (
            <Spinner />
          ) : (
            classes.map((c) => (
              <div key={c.id} className="card p-4">
                <div className="flex items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold">{c.name}</div>
                    <div className="text-xs text-slate-500">
                      Mã lớp: <b className="font-mono text-brand-700 dark:text-brand-300">{c.code}</b> · {c.memberCount} học sinh · {c.assignmentCount} bài giao
                    </div>
                  </div>
                  <button className="btn-ghost px-3 py-1.5 text-xs" onClick={() => setOpen(open === c.id ? null : c.id)}>
                    {open === c.id ? "Đóng" : "Học sinh"}
                  </button>
                  <button className="btn-ghost px-2 py-1.5 text-xs text-rose-600" onClick={() => setDel(c)}>
                    Xoá
                  </button>
                </div>
                {open === c.id && (
                  <div className="mt-3 border-t border-slate-100 pt-3 dark:border-slate-800">
                    <div className="mb-3 flex gap-2">
                      <input className="input" type="email" placeholder="Email học sinh cần thêm" value={addEmail} onChange={(e) => setAddEmail(e.target.value)} />
                      <button className="btn-primary shrink-0" onClick={() => addMember(c.id)}>
                        Thêm
                      </button>
                    </div>
                    {members.length ? (
                      <ul className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
                        {members.map((m) => (
                          <li key={m.id} className="flex items-center gap-2 py-2">
                            <div className="min-w-0 flex-1">
                              <div className="font-medium">{m.name}</div>
                              <div className="text-xs text-slate-500">
                                {m.email} · {m.exams} đề · TB {fmtScore(m.avg)}
                              </div>
                            </div>
                            <Link href={`/admin/reports?userId=${m.id}`} className="text-xs text-brand-600">
                              Kết quả
                            </Link>
                            <button className="text-xs text-rose-600" onClick={() => removeMember(c.id, m.id)}>
                              Gỡ
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-sm text-slate-500">Lớp chưa có học sinh.</p>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
        <div className="space-y-4">
          <form onSubmit={assign} className="card space-y-3 p-5">
            <div className="font-semibold">📌 Giao bài</div>
            <select className="input" value={a.classId} onChange={(e) => setA({ ...a, classId: e.target.value })} required>
              <option value="">— Chọn lớp/nhóm —</option>
              {classes?.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select className="input" value={a.examId} onChange={(e) => setA({ ...a, examId: e.target.value })} required>
              <option value="">— Chọn đề —</option>
              {exams.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.code} · {e.title}
                </option>
              ))}
            </select>
            <input className="input" placeholder="Tiêu đề bài giao (không bắt buộc)" value={a.title} onChange={(e) => setA({ ...a, title: e.target.value })} />
            <div>
              <label className="label">Hạn nộp (không bắt buộc)</label>
              <input className="input" type="datetime-local" value={a.dueAt} onChange={(e) => setA({ ...a, dueAt: e.target.value })} />
            </div>
            <button className="btn-primary w-full">Giao bài</button>
          </form>
          <div className="card divide-y divide-slate-100 dark:divide-slate-800">
            <div className="p-4 font-semibold">Bài đã giao</div>
            {asg.map((x) => (
              <div key={x.id} className="flex items-center gap-3 p-4 text-sm">
                <div className="min-w-0 flex-1">
                  <div className="font-medium">{x.title}</div>
                  <div className="text-xs text-slate-500">
                    {x.className} · {x.examTitle}
                    {x.dueAt ? ` · Hạn ${fmtDate(x.dueAt)}` : ""}
                  </div>
                </div>
                <span className="chip bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-200">
                  {x.done}/{x.members} đã nộp
                </span>
                <button className="text-xs text-rose-600" onClick={() => removeAsg(x.id)}>
                  Huỷ
                </button>
              </div>
            ))}
            {!asg.length && <p className="p-4 text-sm text-slate-500">Chưa giao bài nào.</p>}
          </div>
        </div>
      </div>
      <Modal open={!!del} onClose={() => setDel(null)} title={`Xoá lớp ${del?.name}?`} footer={<><button className="btn-ghost" onClick={() => setDel(null)}>Huỷ</button><button className="btn-danger" onClick={removeClass}>Xoá vĩnh viễn</button></>}>
        <p className="text-sm">Lớp và các bài đã giao cho lớp sẽ bị xoá vĩnh viễn. Tài khoản và kết quả của học sinh vẫn được giữ.</p>
      </Modal>
    </div>
  );
}
