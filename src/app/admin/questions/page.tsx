"use client";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { katexErrors } from "@/lib/latex-check";
import { api } from "@/lib/client";
import { PageHeader, Spinner, Empty, LevelBadge, Modal } from "@/components/ui";
import { QuestionView } from "@/components/QuestionView";
import { MathText } from "@/components/MathText";
import { useToast } from "@/components/Providers";
import type { BankQuestion, Question, QType, Level } from "@/lib/types";

const blank = {
  id: "",
  type: "mcq" as QType,
  level: "TH" as Level,
  topic: "dao-ham",
  stem: "",
  options: ["", "", "", ""],
  answer: 0,
  statements: ["", "", "", ""],
  tfAnswers: [true, true, true, true],
  saAnswer: "",
  saDecimals: 0,
  solution: "",
  figure: "",
  figureNote: "",
  verified: false,
  origin: "manual",
  aiCheck: undefined as BankQuestion["aiCheck"],
};
type Form = typeof blank;

function QuestionsAdmin() {
  const sp = useSearchParams();
  const toast = useToast();
  const [list, setList] = useState<BankQuestion[] | null>(null);
  const [topics, setTopics] = useState<{ key: string; name: string }[]>([]);
  const [filter, setFilter] = useState({ topic: "", type: "", level: "", q: "", verified: "" });
  const [sel, setSel] = useState<string[]>([]);
  const [form, setForm] = useState<Form | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [del, setDel] = useState<BankQuestion | null>(null);

  const load = useCallback(() => {
    api<{ questions: BankQuestion[] }>("admin.questions.list", filter)
      .then((r) => {
        setList(r.questions);
        const eid = sp.get("edit");
        const target = eid && r.questions.find((q) => q.id === eid);
        if (target && !form) edit(target);
      })
      .catch((e) => toast(e.message, "error"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter, toast]);
  useEffect(load, [load]);
  useEffect(() => {
    api<{ topics: { key: string; name: string }[] }>("topics.list").then((r) => setTopics(r.topics));
  }, []);
  const tName = (k: string) => topics.find((t) => t.key === k)?.name || k;

  const edit = (q?: BankQuestion) => {
    setErrors([]);
    if (!q) return setForm({ ...blank, topic: topics[0]?.key || "dao-ham", options: ["", "", "", ""], statements: ["", "", "", ""], tfAnswers: [true, true, true, true] });
    setForm({
      ...blank,
      ...q,
      options: q.options || ["", "", "", ""],
      answer: q.answer ?? 0,
      statements: q.statements || ["", "", "", ""],
      tfAnswers: q.tfAnswers || [true, true, true, true],
      saAnswer: q.saAnswer !== undefined ? String(q.saAnswer).replace(".", ",") : "",
      saDecimals: q.saDecimals ?? 0,
      figure: q.figure || "",
      figureNote: q.figureNote || "",
      origin: q.origin || "manual",
    });
  };

  const payload = (f: Form) => ({ ...f, id: f.id || undefined, saAnswer: f.saAnswer.replace(",", "."), figure: f.figure || undefined });

  const katexIssues = useMemo(() => {
    if (!form) return [];
    const texts = [form.stem, form.solution, ...(form.type === "mcq" ? form.options : form.type === "tf" ? form.statements : [])];
    return Array.from(new Set(texts.flatMap((t) => katexErrors(t))));
  }, [form]);

  const preview: Question | null = useMemo(() => {
    if (!form) return null;
    const n = Number(form.saAnswer.replace(",", "."));
    return {
      type: form.type,
      level: form.level,
      topic: form.topic,
      stem: form.stem || "(Đề bài)",
      options: form.options,
      answer: form.answer,
      statements: form.statements,
      tfAnswers: form.tfAnswers,
      saAnswer: isFinite(n) ? n : undefined,
      saDecimals: form.saDecimals,
      solution: form.solution || "(Lời giải)",
      figure: form.figure.trim().startsWith("<svg") ? form.figure : undefined,
      source: "preview",
      verified: form.verified,
    };
  }, [form]);

  const check = async () => {
    if (!form) return;
    const r = await api<{ valid: boolean; errors: string[] }>("admin.questions.validate", { question: payload(form) });
    const all = [...r.errors, ...katexIssues];
    setErrors(all);
    toast(!all.length ? "Câu hỏi hợp lệ: cấu trúc, công thức và đáp án đều đạt." : "Câu hỏi còn lỗi, xem danh sách bên dưới.", r.valid ? "success" : "error");
  };

  const save = async () => {
    if (!form) return;
    setBusy(true);
    try {
      if (form.verified && katexIssues.length) throw new Error("Công thức còn lỗi hiển thị, chưa thể xác thực: " + katexIssues[0]);
      await api("admin.questions.save", { question: payload(form) });
      toast("Đã lưu câu hỏi.", "success");
      setForm(null);
      load();
    } catch (e) {
      setErrors([(e as Error).message]);
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!del) return;
    try {
      await api("admin.questions.delete", { id: del.id });
      toast("Đã xoá câu hỏi.", "success");
      load();
    } catch (e) {
      toast((e as Error).message, "error");
    }
    setDel(null);
  };

  const approve = async (ids: string[], verified = true) => {
    try {
      const r = await api<{ done: string[]; skipped: string[] }>("admin.questions.approve", { ids, verified });
      toast(verified ? `Đã duyệt ${r.done.length} câu${r.skipped.length ? `; ${r.skipped.length} câu còn lỗi chưa duyệt được` : ""}.` : `Đã bỏ duyệt ${r.done.length} câu.`, r.skipped.length ? "info" : "success");
      setSel([]);
      load();
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };

  if (form) {
    const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm({ ...form, [k]: v });
    return (
      <div className="page-enter">
        <PageHeader title={form.id ? "Sửa câu hỏi" : "Thêm câu hỏi"} subtitle="Viết công thức trong $...$ (trong dòng) hoặc $$...$$ (dòng riêng). Xem trước hiển thị ngay bên phải." actions={<button className="btn-ghost" onClick={() => setForm(null)}>← Quay lại danh sách</button>} />
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="card space-y-4 p-5">
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="label">Loại câu</label>
                <select className="input" value={form.type} onChange={(e) => set("type", e.target.value as QType)}>
                  <option value="mcq">Trắc nghiệm</option>
                  <option value="tf">Đúng/Sai</option>
                  <option value="sa">Trả lời ngắn</option>
                </select>
              </div>
              <div>
                <label className="label">Mức độ</label>
                <select className="input" value={form.level} onChange={(e) => set("level", e.target.value as Level)}>
                  <option value="NB">Nhận biết</option>
                  <option value="TH">Thông hiểu</option>
                  <option value="VD">Vận dụng</option>
                  <option value="VDC">Vận dụng cao</option>
                </select>
              </div>
              <div>
                <label className="label">Chuyên đề</label>
                <select className="input" value={form.topic} onChange={(e) => set("topic", e.target.value)}>
                  {topics.map((t) => (
                    <option key={t.key} value={t.key}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="label">Đề bài</label>
              <textarea className="input min-h-[110px] font-mono text-sm" value={form.stem} onChange={(e) => set("stem", e.target.value)} placeholder="Ví dụ: Tính $\displaystyle\int_0^1 2x\,dx$." />
            </div>
            {form.type === "mcq" && (
              <div className="space-y-2">
                <label className="label">Phương án (chọn đáp án đúng)</label>
                {form.options.map((o, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <input type="radio" name="ans" className="h-4 w-4 accent-emerald-600" checked={form.answer === i} onChange={() => set("answer", i)} aria-label={`Đáp án ${"ABCD"[i]}`} />
                    <span className="w-5 font-bold">{"ABCD"[i]}</span>
                    <input className="input font-mono text-sm" value={o} onChange={(e) => set("options", form.options.map((x, j) => (j === i ? e.target.value : x)))} />
                  </div>
                ))}
              </div>
            )}
            {form.type === "tf" && (
              <div className="space-y-2">
                <label className="label">Bốn mệnh đề và đáp án</label>
                {form.statements.map((o, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <span className="w-5 font-bold">{"abcd"[i]})</span>
                    <input className="input font-mono text-sm" value={o} onChange={(e) => set("statements", form.statements.map((x, j) => (j === i ? e.target.value : x)))} />
                    <select className="input w-24" value={form.tfAnswers[i] ? "1" : "0"} onChange={(e) => set("tfAnswers", form.tfAnswers.map((x, j) => (j === i ? e.target.value === "1" : x)))}>
                      <option value="1">Đúng</option>
                      <option value="0">Sai</option>
                    </select>
                  </div>
                ))}
              </div>
            )}
            {form.type === "sa" && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label">Đáp số</label>
                  <input className="input font-mono" value={form.saAnswer} onChange={(e) => set("saAnswer", e.target.value)} placeholder="VD: 2,5" />
                </div>
                <div>
                  <label className="label">Số chữ số thập phân</label>
                  <select className="input" value={form.saDecimals} onChange={(e) => set("saDecimals", Number(e.target.value))}>
                    <option value={0}>0 (số nguyên)</option>
                    <option value={1}>1 (hàng phần mười)</option>
                    <option value={2}>2 (hàng phần trăm)</option>
                  </select>
                </div>
                <p className="col-span-2 text-xs text-slate-500">Đáp số phải viết được trong 4 ký tự (gồm dấu “-” và dấu “,”) như phiếu trả lời ngắn.</p>
              </div>
            )}
            <div>
              <label className="label">Lời giải chi tiết (giải thích cách làm và các bước biến đổi)</label>
              <textarea className="input min-h-[140px] font-mono text-sm" value={form.solution} onChange={(e) => set("solution", e.target.value)} />
            </div>
            <div>
              <label className="label">Hình vẽ (mã SVG, không bắt buộc)</label>
              <textarea className="input min-h-[70px] font-mono text-xs" value={form.figure} onChange={(e) => set("figure", e.target.value)} placeholder="<svg ...>...</svg>" />
            </div>
            <label className="flex items-start gap-2 rounded-xl bg-emerald-50 p-3 text-sm dark:bg-emerald-900/20">
              <input type="checkbox" className="mt-0.5 h-4 w-4 accent-emerald-600" checked={form.verified} onChange={(e) => set("verified", e.target.checked)} />
              <span>
                <b>Đã xác thực</b> — tôi đã kiểm tra đề bài, đáp án và lời giải. Chỉ câu đã xác thực mới được đưa vào đề chính thức và bài luyện tập.
              </span>
            </label>
            {errors.length > 0 && (
              <ul className="list-inside list-disc rounded-xl bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-900/30 dark:text-rose-300">
                {errors.map((e, i) => (
                  <li key={i}>{e}</li>
                ))}
              </ul>
            )}
            <div className="flex flex-wrap gap-2">
              <button className="btn-primary" disabled={busy} onClick={save}>
                {busy ? "Đang lưu..." : "Lưu câu hỏi"}
              </button>
              <button className="btn-ghost" onClick={check}>
                Kiểm tra tự động
              </button>
            </div>
          </div>
          <div className="lg:sticky lg:top-20 lg:self-start">
            <div className="mb-2 text-sm font-semibold text-slate-500">Xem trước (kèm đáp án và lời giải)</div>
            {preview && <QuestionView q={preview} index={0} mode="preview" topicNames={Object.fromEntries(topics.map((t) => [t.key, t.name]))} />}
            {form.figureNote && (
              <div className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-900/20 dark:text-amber-200">
                <b>Đề gốc có hình vẽ:</b> {form.figureNote}. Hãy dán mã SVG của hình (hoặc chỉnh đề để không cần hình) trước khi xác thực.
              </div>
            )}
            {form.aiCheck && (
              <div className={`mt-3 rounded-xl p-3 text-sm ${form.aiCheck.status === "match" ? "bg-sky-50 text-sky-800 dark:bg-sky-900/20 dark:text-sky-200" : "bg-rose-50 text-rose-800 dark:bg-rose-900/20 dark:text-rose-200"}`}>
                <b>Đối chiếu AI:</b> {form.aiCheck.status === "match" ? "AI giải độc lập ra cùng đáp án." : form.aiCheck.status === "mismatch" ? `AI giải độc lập ra đáp án khác (${form.aiCheck.solverAnswer}). Cần kiểm tra kỹ.` : "AI chưa giải được câu này."}
                {form.aiCheck.note ? <div className="mt-1 opacity-80">{form.aiCheck.note}</div> : null}
              </div>
            )}
            {katexIssues.length > 0 && (
              <ul className="mt-3 list-inside list-disc rounded-xl bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-900/30 dark:text-rose-300">
                {katexIssues.map((e, i) => (
                  <li key={i}>{e}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="page-enter">
      <PageHeader
        title="Ngân hàng câu hỏi"
        subtitle="Câu hỏi do giáo viên soạn. Ngoài ra hệ thống có các mẫu câu tự sinh đã được kiểm chứng (xem ở mục Đề thi)."
        actions={
          <button className="btn-primary" onClick={() => edit()}>
            ➕ Thêm câu hỏi
          </button>
        }
      />
      <div className="mb-4 grid gap-2 sm:grid-cols-4">
        <select className="input" value={filter.topic} onChange={(e) => setFilter({ ...filter, topic: e.target.value })}>
          <option value="">Mọi chuyên đề</option>
          {topics.map((t) => (
            <option key={t.key} value={t.key}>
              {t.name}
            </option>
          ))}
        </select>
        <select className="input" value={filter.type} onChange={(e) => setFilter({ ...filter, type: e.target.value })}>
          <option value="">Mọi loại câu</option>
          <option value="mcq">Trắc nghiệm</option>
          <option value="tf">Đúng/Sai</option>
          <option value="sa">Trả lời ngắn</option>
        </select>
        <select className="input" value={filter.level} onChange={(e) => setFilter({ ...filter, level: e.target.value })}>
          <option value="">Mọi mức độ</option>
          <option value="NB">Nhận biết</option>
          <option value="TH">Thông hiểu</option>
          <option value="VD">Vận dụng</option>
          <option value="VDC">Vận dụng cao</option>
        </select>
        <input className="input" placeholder="Tìm trong đề bài..." value={filter.q} onChange={(e) => setFilter({ ...filter, q: e.target.value })} />
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {[
          ["", "Tất cả"],
          ["false", "Chưa xác thực"],
          ["true", "Đã xác thực"],
        ].map(([v, t]) => (
          <button key={v} onClick={() => setFilter({ ...filter, verified: v })} className={`rounded-lg px-3 py-1.5 text-sm font-medium ${filter.verified === v ? "bg-violet-600 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700"}`}>
            {t}
          </button>
        ))}
        {list && list.some((q) => !q.verified && q.aiCheck?.status === "match") && (
          <button className="btn-ghost px-3 py-1.5 text-xs" onClick={() => approve(list.filter((q) => !q.verified && q.aiCheck?.status === "match").map((q) => q.id))}>
            ✓ Duyệt mọi câu AI đối chiếu khớp
          </button>
        )}
        {sel.length > 0 && (
          <>
            <span className="ml-auto text-sm text-slate-500">Đã chọn {sel.length}</span>
            <button className="btn-primary px-3 py-1.5 text-xs" onClick={() => approve(sel)}>
              Duyệt
            </button>
            <button className="btn-ghost px-3 py-1.5 text-xs" onClick={() => approve(sel, false)}>
              Bỏ duyệt
            </button>
          </>
        )}
      </div>
      {!list ? (
        <Spinner />
      ) : !list.length ? (
        <Empty title="Chưa có câu hỏi trong ngân hàng">Bấm “Thêm câu hỏi” để soạn câu mới.</Empty>
      ) : (
        <div className="space-y-3">
          {list.map((q) => (
            <div key={q.id} className="card flex flex-col gap-3 p-4 sm:flex-row">
              <input type="checkbox" className="mt-1 h-4 w-4 shrink-0 accent-violet-600" checked={sel.includes(q.id)} onChange={(e) => setSel(e.target.checked ? [...sel, q.id] : sel.filter((x) => x !== q.id))} aria-label="Chọn câu" />
              <div className="min-w-0 flex-1">
                <div className="mb-1 flex flex-wrap items-center gap-2 text-xs">
                  <span className="chip bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">{q.type === "mcq" ? "Trắc nghiệm" : q.type === "tf" ? "Đúng/Sai" : "Trả lời ngắn"}</span>
                  <LevelBadge level={q.level} />
                  <span className="text-slate-500">{tName(q.topic)}</span>
                  {q.verified ? <span className="chip bg-emerald-100 text-emerald-700">✓ Đã xác thực</span> : <span className="chip bg-amber-100 text-amber-700">Chưa xác thực</span>}
                  {q.origin && q.origin !== "manual" && <span className="chip bg-violet-100 text-violet-700">{q.origin === "pdf" ? "Từ PDF" : "AI sinh"}</span>}
                  {q.aiCheck && <span className={`chip ${q.aiCheck.status === "match" ? "bg-sky-100 text-sky-700" : "bg-rose-100 text-rose-700"}`}>{q.aiCheck.status === "match" ? "Đối chiếu khớp" : q.aiCheck.status === "mismatch" ? "Đối chiếu lệch" : "Chưa đối chiếu được"}</span>}
                  {q.figureNote && !q.figure && <span className="chip bg-amber-100 text-amber-700">Thiếu hình</span>}
                </div>
                <MathText text={q.stem} className="text-sm" />
              </div>
              <div className="flex shrink-0 gap-2 sm:flex-col">
                <button className="btn-ghost px-3 py-1.5 text-xs" onClick={() => edit(q)}>
                  Sửa
                </button>
                <button className="btn-ghost px-3 py-1.5 text-xs text-rose-600" onClick={() => setDel(q)}>
                  Xoá
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
      <Modal
        open={!!del}
        onClose={() => setDel(null)}
        title="Xoá câu hỏi?"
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
        <p className="text-sm">Câu hỏi sẽ bị xoá vĩnh viễn và không thể khôi phục. Câu đang được dùng trong đề sẽ không xoá được.</p>
      </Modal>
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<Spinner />}>
      <QuestionsAdmin />
    </Suspense>
  );
}
