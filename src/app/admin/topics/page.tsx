"use client";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client";
import { PageHeader, Spinner, Modal, LevelBadge } from "@/components/ui";
import { MathText } from "@/components/MathText";
import { useToast } from "@/components/Providers";
import type { Topic, Level } from "@/lib/types";

const LEVELS: Level[] = ["NB", "TH", "VD", "VDC"];
type Form = { id: string; key: string; name: string; summary: string; keyPoints: string; formulas: string; examples: { problem: string; solution: string }[]; levels: Level[] };

export default function TopicsAdmin() {
  const toast = useToast();
  const [list, setList] = useState<Topic[] | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [del, setDel] = useState<Topic | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api<{ topics: Topic[] }>("admin.topics.list")
      .then((r) => setList(r.topics))
      .catch((e) => toast(e.message, "error"));
  }, [toast]);
  useEffect(load, [load]);

  const edit = (t?: Topic) =>
    setForm(
      t
        ? { id: t.id, key: t.key, name: t.name, summary: t.summary, keyPoints: t.keyPoints.join("\n"), formulas: t.formulas.join("\n"), examples: t.examples.map((e) => ({ ...e })), levels: [...t.levels] }
        : { id: "", key: "", name: "", summary: "", keyPoints: "", formulas: "", examples: [], levels: [...LEVELS] },
    );

  const save = async () => {
    if (!form) return;
    setBusy(true);
    try {
      const body = { ...form, keyPoints: form.keyPoints.split("\n"), formulas: form.formulas.split("\n") };
      await api("admin.topics.save", { topic: body });
      toast("Đã lưu chuyên đề.", "success");
      setForm(null);
      load();
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  };
  const move = async (i: number, d: number) => {
    if (!list) return;
    const a = [...list];
    const j = i + d;
    if (j < 0 || j >= a.length) return;
    [a[i], a[j]] = [a[j], a[i]];
    setList(a);
    await api("admin.topics.reorder", { ids: a.map((t) => t.id) }).catch((e) => toast(e.message, "error"));
  };
  const remove = async () => {
    if (!del) return;
    await api("admin.topics.delete", { id: del.id })
      .then(() => toast("Đã xoá chuyên đề.", "success"))
      .catch((e) => toast(e.message, "error"));
    setDel(null);
    load();
  };

  if (form)
    return (
      <div className="page-enter">
        <PageHeader title={form.id ? "Sửa chuyên đề" : "Thêm chuyên đề"} actions={<button className="btn-ghost" onClick={() => setForm(null)}>← Quay lại</button>} />
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="card space-y-3 p-5">
            <div>
              <label className="label">Tên chuyên đề</label>
              <input className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            {!form.id && (
              <div>
                <label className="label">Khoá (không dấu, dùng để liên kết câu hỏi; để trống sẽ tự tạo)</label>
                <input className="input font-mono" value={form.key} onChange={(e) => setForm({ ...form, key: e.target.value })} placeholder="vd: so-phuc" />
              </div>
            )}
            <div>
              <label className="label">Tóm tắt</label>
              <textarea className="input min-h-[60px]" value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} />
            </div>
            <div>
              <label className="label">Kiến thức trọng tâm (mỗi dòng một ý, hỗ trợ $LaTeX$)</label>
              <textarea className="input min-h-[120px] font-mono text-sm" value={form.keyPoints} onChange={(e) => setForm({ ...form, keyPoints: e.target.value })} />
            </div>
            <div>
              <label className="label">Công thức cần nhớ (mỗi dòng một công thức)</label>
              <textarea className="input min-h-[90px] font-mono text-sm" value={form.formulas} onChange={(e) => setForm({ ...form, formulas: e.target.value })} />
            </div>
            <div>
              <label className="label">Mức độ mở cho học sinh luyện tập</label>
              <div className="flex flex-wrap gap-2">
                {LEVELS.map((l) => (
                  <label key={l} className="flex items-center gap-1.5 text-sm">
                    <input type="checkbox" className="accent-brand-600" checked={form.levels.includes(l)} onChange={(e) => setForm({ ...form, levels: e.target.checked ? [...form.levels, l] : form.levels.filter((x) => x !== l) })} />
                    <LevelBadge level={l} />
                  </label>
                ))}
              </div>
            </div>
            <div>
              <div className="mb-2 flex items-center justify-between">
                <span className="label mb-0">Ví dụ mẫu</span>
                <button className="btn-ghost px-2 py-1 text-xs" onClick={() => setForm({ ...form, examples: [...form.examples, { problem: "", solution: "" }] })}>
                  + Thêm ví dụ
                </button>
              </div>
              {form.examples.map((ex, i) => (
                <div key={i} className="mb-3 space-y-2 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
                  <textarea className="input min-h-[50px] font-mono text-sm" placeholder="Đề bài ví dụ" value={ex.problem} onChange={(e) => setForm({ ...form, examples: form.examples.map((x, j) => (j === i ? { ...x, problem: e.target.value } : x)) })} />
                  <textarea className="input min-h-[60px] font-mono text-sm" placeholder="Lời giải" value={ex.solution} onChange={(e) => setForm({ ...form, examples: form.examples.map((x, j) => (j === i ? { ...x, solution: e.target.value } : x)) })} />
                  <button className="text-xs text-rose-600" onClick={() => setForm({ ...form, examples: form.examples.filter((_, j) => j !== i) })}>
                    Xoá ví dụ
                  </button>
                </div>
              ))}
            </div>
            <button className="btn-primary" disabled={busy} onClick={save}>
              {busy ? "Đang lưu..." : "Lưu chuyên đề"}
            </button>
          </div>
          <div className="card space-y-3 p-5 lg:sticky lg:top-20 lg:self-start">
            <div className="text-sm font-semibold text-slate-500">Xem trước</div>
            <h3 className="text-xl font-bold">{form.name || "(Tên chuyên đề)"}</h3>
            <p className="text-sm text-slate-600 dark:text-slate-300">{form.summary}</p>
            {form.keyPoints
              .split("\n")
              .filter(Boolean)
              .map((k, i) => (
                <MathText key={i} text={"• " + k} />
              ))}
            {form.formulas
              .split("\n")
              .filter(Boolean)
              .map((k, i) => (
                <div key={i} className="rounded-lg bg-brand-50/60 px-3 py-2 dark:bg-brand-900/15">
                  <MathText text={k} />
                </div>
              ))}
          </div>
        </div>
      </div>
    );

  return (
    <div className="page-enter">
      <PageHeader title="Chuyên đề" subtitle="Thêm, sửa, xoá, sắp xếp thứ tự và bật/tắt mức độ luyện tập." actions={<button className="btn-primary" onClick={() => edit()}>➕ Thêm chuyên đề</button>} />
      {!list ? (
        <Spinner />
      ) : (
        <div className="card divide-y divide-slate-100 dark:divide-slate-800">
          {list.map((t, i) => (
            <div key={t.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center">
              <span className="w-8 font-bold text-slate-400">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <div className="font-semibold">{t.name}</div>
                <div className="mt-1 flex flex-wrap gap-1">
                  {t.levels.map((l) => (
                    <LevelBadge key={l} level={l} />
                  ))}
                  <span className="text-xs text-slate-400">· khoá: {t.key}</span>
                </div>
              </div>
              <div className="flex gap-1">
                <button className="btn-ghost px-2 py-1 text-xs" onClick={() => move(i, -1)}>
                  ↑
                </button>
                <button className="btn-ghost px-2 py-1 text-xs" onClick={() => move(i, 1)}>
                  ↓
                </button>
                <button className="btn-ghost px-2 py-1 text-xs" onClick={() => edit(t)}>
                  Sửa
                </button>
                <button className="btn-ghost px-2 py-1 text-xs text-rose-600" onClick={() => setDel(t)}>
                  Xoá
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      <Modal open={!!del} onClose={() => setDel(null)} title={`Xoá chuyên đề “${del?.name}”?`} footer={<><button className="btn-ghost" onClick={() => setDel(null)}>Huỷ</button><button className="btn-danger" onClick={remove}>Xoá vĩnh viễn</button></>}>
        <p className="text-sm">Nội dung chuyên đề sẽ bị xoá vĩnh viễn. Câu hỏi và kết quả học sinh không bị xoá.</p>
      </Modal>
    </div>
  );
}
