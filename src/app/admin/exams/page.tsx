"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api, fmtDate } from "@/lib/client";
import { PageHeader, Spinner, Modal } from "@/components/ui";
import { useToast } from "@/components/Providers";
import { examGradient } from "@/lib/palette";

interface Row {
  id: string;
  code: string;
  title: string;
  duration: number;
  questionCount: number;
  published: boolean;
  parentId?: string;
  ownerOnly: boolean;
  attempts: number;
  pending: number;
  source: string;
  createdAt: string;
  creatorRole: string;
  number?: number;
  color?: number;
  guest?: boolean;
}

export default function ExamsAdmin() {
  const toast = useToast();
  const [list, setList] = useState<Row[] | null>(null);
  const [del, setDel] = useState<Row | null>(null);
  const [showStudent, setShowStudent] = useState(false);
  const [gen, setGen] = useState({ open: false, count: 1, guest: false, published: true, busy: false });
  const generateNext = async () => {
    setGen((g) => ({ ...g, busy: true }));
    try {
      const r = await api<{ exams: { title: string }[] }>("admin.exams.generateNext", { count: gen.count, guest: gen.guest, published: gen.published });
      toast("Đã sinh: " + r.exams.map((x) => x.title).join(", "), "success");
      setGen((g) => ({ ...g, open: false, busy: false }));
      load();
    } catch (er) {
      toast((er as Error).message, "error");
      setGen((g) => ({ ...g, busy: false }));
    }
  };
  const load = useCallback(() => {
    api<{ exams: Row[] }>("admin.exams.list")
      .then((r) => setList(r.exams))
      .catch((e) => toast(e.message, "error"));
  }, [toast]);
  useEffect(load, [load]);

  const toggle = async (e: Row) => {
    try {
      await api("admin.exams.publish", { id: e.id, published: !e.published });
      toast(e.published ? "Đã ẩn đề." : "Đã công khai đề.", "success");
      load();
    } catch (er) {
      toast((er as Error).message, "error");
    }
  };
  const remove = async () => {
    if (!del) return;
    try {
      await api("admin.exams.delete", { id: del.id });
      toast("Đã xoá đề.", "success");
      load();
    } catch (er) {
      toast((er as Error).message, "error");
    }
    setDel(null);
  };

  const shown = (list || [])
    .filter((e) => showStudent || !e.ownerOnly)
    .sort((a, b) => (a.number ?? 9999) - (b.number ?? 9999) || b.createdAt.localeCompare(a.createdAt));
  return (
    <div className="page-enter">
      <PageHeader
        title="Quản lý đề thi"
        subtitle="Tạo, sửa, ẩn/hiện, xoá đề. Đề tương đương do học sinh tự tạo chỉ hiển thị với học sinh đó."
        actions={
          <div className="flex flex-wrap gap-2">
            <button className="btn text-white shadow" style={{ background: "linear-gradient(90deg,#db2777,#f59e0b)" }} onClick={() => setGen((g) => ({ ...g, open: true }))}>
              ✨ Sinh đề mới (Đề 31, 32…)
            </button>
            <Link href="/admin/exams/edit?id=new" className="btn-primary">
              ➕ Tự soạn đề
            </Link>
          </div>
        }
      />
      <label className="mb-3 flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
        <input type="checkbox" className="accent-brand-600" checked={showStudent} onChange={(e) => setShowStudent(e.target.checked)} /> Hiện cả đề tương đương do học sinh tạo
      </label>
      {!list ? (
        <Spinner />
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500 dark:bg-slate-800/60">
              <tr>
                <th className="px-4 py-3">Mã đề</th>
                <th className="px-4 py-3">Tên đề</th>
                <th className="px-4 py-3">Số câu</th>
                <th className="px-4 py-3">Thời gian</th>
                <th className="px-4 py-3">Lượt làm</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {shown.map((e) => (
                <tr key={e.id}>
                  <td className="px-4 py-3 font-mono text-xs">
                    <span className="flex items-center gap-2">
                      {e.number ? (
                        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-xs font-black text-white" style={{ background: examGradient(e.color ?? e.number - 1) }}>
                          {String(e.number).padStart(2, "0")}
                        </span>
                      ) : null}
                      {e.code}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium">{e.title}</div>
                    <div className="text-xs text-slate-500">
                      {e.guest ? "🌐 Luyện tự do · " : ""}{e.creatorRole === "system" ? "Đề mẫu" : e.ownerOnly ? "Học sinh tạo" : e.source === "pdf" ? "Từ PDF (AI)" : e.source === "ai" ? "AI sinh" : "Giáo viên"} · {fmtDate(e.createdAt)}
                    </div>
                  </td>
                  <td className="px-4 py-3">{e.questionCount}</td>
                  <td className="px-4 py-3">{e.duration} phút</td>
                  <td className="px-4 py-3">{e.attempts}</td>
                  <td className="px-4 py-3">
                    {e.pending ? <span className="chip bg-amber-100 text-amber-700">Chờ duyệt {e.pending} câu</span> : e.published ? <span className="chip bg-emerald-100 text-emerald-700">Công khai</span> : <span className="chip bg-slate-200 text-slate-600">Ẩn</span>}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex justify-end gap-1">
                      <Link href={`/exams/view?id=${e.id}`} className="btn-ghost px-2 py-1 text-xs">
                        Xem
                      </Link>
                      <Link href={`/admin/exams/edit?id=${e.id}`} className="btn-ghost px-2 py-1 text-xs">
                        Sửa
                      </Link>
                      <button className="btn-ghost px-2 py-1 text-xs" disabled={!!e.pending && !e.published} title={e.pending ? "Duyệt hết câu trước khi công khai" : ""} onClick={() => toggle(e)}>
                        {e.published ? "Ẩn" : "Hiện"}
                      </button>
                      <button className="btn-ghost px-2 py-1 text-xs text-rose-600" onClick={() => setDel(e)}>
                        Xoá
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Modal
        open={gen.open}
        onClose={() => setGen((g) => ({ ...g, open: false }))}
        title="✨ Sinh đề mới theo cấu trúc 2026"
        footer={
          <>
            <button className="btn-ghost" onClick={() => setGen((g) => ({ ...g, open: false }))}>
              Huỷ
            </button>
            <button className="btn-primary" disabled={gen.busy} onClick={generateNext}>
              {gen.busy ? "Đang sinh…" : `Sinh ${gen.count} đề`}
            </button>
          </>
        }
      >
        <p className="mb-3 text-sm text-slate-600 dark:text-slate-300">
          Mỗi đề gồm 12 câu trắc nghiệm, 4 câu Đúng/Sai, 6 câu trả lời ngắn (90 phút), sinh từ ngân hàng mẫu đã kiểm chứng đáp án. Đề được đánh số tiếp theo (Đề 31, 32…) để thầy/cô giao cho lớp.
        </p>
        <label className="label">Số đề cần sinh (1–10)</label>
        <input type="number" min={1} max={10} className="input mb-3" value={gen.count} onChange={(e) => setGen((g) => ({ ...g, count: Math.min(10, Math.max(1, Number(e.target.value) || 1)) }))} />
        <label className="mb-2 flex items-center gap-2 text-sm">
          <input type="checkbox" checked={gen.published} onChange={(e) => setGen((g) => ({ ...g, published: e.target.checked }))} /> Công khai cho học sinh đã đăng nhập
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={gen.guest} onChange={(e) => setGen((g) => ({ ...g, guest: e.target.checked }))} /> Cho luyện tự do không cần đăng nhập
        </label>
      </Modal>
      <Modal
        open={!!del}
        onClose={() => setDel(null)}
        title={`Xoá đề ${del?.code}?`}
        footer={
          <>
            <button className="btn-ghost" onClick={() => setDel(null)}>
              Huỷ
            </button>
            <button className="btn-danger" onClick={remove}>
              Xoá vĩnh viễn
            </button>
          </>
        }
      >
        <p className="text-sm">Đề và các lượt giao bài của đề sẽ bị xoá vĩnh viễn. Kết quả học sinh đã làm vẫn được giữ trong lịch sử.</p>
      </Modal>
    </div>
  );
}
