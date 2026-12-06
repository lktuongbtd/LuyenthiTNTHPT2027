"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";
import { PageHeader, Bar } from "@/components/ui";
import { useToast } from "@/components/Providers";
import { DraftList, TOPIC_OPTIONS, withIds, inBatches, draftPayload, draftIssues, type Draft } from "@/components/DraftList";

export default function AIGeneratePage() {
  const toast = useToast();
  const router = useRouter();
  const [f, setF] = useState({ topic: "dao-ham", level: "TH", type: "mcq", count: 5, request: "" });
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [sel, setSel] = useState<string[]>([]);
  const [busy, setBusy] = useState("");
  const [prog, setProg] = useState<[number, number] | null>(null);
  const [approve, setApprove] = useState(false);
  const [set, setSet] = useState({ title: "", code: "", duration: 45 });

  const check = async (list: Draft[]) => {
    setBusy("AI đang giải độc lập để đối chiếu đáp án...");
    const checked = await inBatches(
      list,
      4,
      async (b) => {
        const r = await api<{ checks: Draft["aiCheck"][] }>("ai.check", { questions: b.map(draftPayload) }, { timeoutMs: 330000 });
        return b.map((d, i) => ({ ...d, aiCheck: r.checks[i] }));
      },
      (a, t) => setProg([a, t]),
    );
    return checked;
  };

  const generate = async () => {
    setBusy("AI đang soạn câu hỏi...");
    setProg([0, f.count]);
    try {
      const sizes: number[] = [];
      for (let n = f.count; n > 0; n -= 5) sizes.push(Math.min(5, n));
      let made: Draft[] = [];
      for (const s of sizes) {
        const r = await api<{ questions: Draft[] }>("ai.generate", { ...f, count: s }, { timeoutMs: 330000 });
        made = [...made, ...withIds(r.questions)];
        setProg([made.length, f.count]);
      }
      const checked = await check(made);
      setDrafts((old) => [...old, ...checked]);
      toast(`AI đã soạn ${checked.length} câu, ${checked.filter((d) => d.aiCheck?.status === "match").length} câu đối chiếu khớp.`, "success");
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy("");
      setProg(null);
    }
  };

  const recheckSelected = async () => {
    const list = drafts.filter((d) => sel.includes(d._id!));
    if (!list.length) return toast("Hãy chọn câu cần đối chiếu.", "error");
    try {
      const done = await check(list);
      setDrafts(drafts.map((d) => done.find((x) => x._id === d._id) || d));
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy("");
      setProg(null);
    }
  };

  const chosen = () => (sel.length ? drafts.filter((d) => sel.includes(d._id!)) : drafts);

  const saveBank = async () => {
    const list = chosen();
    if (!list.length) return;
    setBusy("Đang lưu vào ngân hàng...");
    try {
      const r = await api<{ ids: string[]; approved: number }>("admin.questions.saveMany", { questions: list.map(draftPayload), approveMatched: approve });
      toast(`Đã lưu ${r.ids.length} câu vào ngân hàng${r.approved ? `, duyệt ${r.approved} câu` : " (chờ duyệt)"}.`, "success");
      setDrafts(drafts.filter((d) => !list.includes(d)));
      setSel([]);
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy("");
    }
  };

  const saveSet = async () => {
    const list = chosen();
    if (!list.length) return;
    setBusy("Đang lưu bộ đề...");
    try {
      const r = await api("admin.saveSet", { ...set, origin: "ai", questions: list.map(draftPayload), approveMatched: approve });
      toast(`Đã lưu bộ đề ${r.exam.code}. Hãy duyệt các câu rồi công khai.`, "success");
      router.push(`/admin/exams/edit?id=${r.exam.id}`);
    } catch (e) {
      toast((e as Error).message, "error");
      setBusy("");
    }
  };

  const good = drafts.filter((d) => !draftIssues(d).length && d.aiCheck?.status === "match").length;

  return (
    <div className="page-enter">
      <PageHeader title="Sinh câu hỏi bằng AI" subtitle="AI soạn câu theo chuyên đề và mức độ, sau đó tự giải độc lập để đối chiếu đáp án. Câu chỉ được dùng trong đề sau khi giáo viên duyệt." />
      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        <div className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          <div className="card space-y-3 p-5">
            <div>
              <label className="label">Chuyên đề</label>
              <select className="input" value={f.topic} onChange={(e) => setF({ ...f, topic: e.target.value })}>
                {TOPIC_OPTIONS.map(([k, n]) => (
                  <option key={k} value={k}>
                    {n}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="label">Mức độ</label>
                <select className="input" value={f.level} onChange={(e) => setF({ ...f, level: e.target.value })}>
                  <option value="NB">Nhận biết</option>
                  <option value="TH">Thông hiểu</option>
                  <option value="VD">Vận dụng</option>
                  <option value="VDC">Vận dụng cao</option>
                </select>
              </div>
              <div>
                <label className="label">Loại câu</label>
                <select className="input" value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>
                  <option value="mcq">Trắc nghiệm</option>
                  <option value="tf">Đúng/Sai</option>
                  <option value="sa">Trả lời ngắn</option>
                </select>
              </div>
            </div>
            <div>
              <label className="label">Số câu: {f.count}</label>
              <input type="range" min={1} max={20} value={f.count} onChange={(e) => setF({ ...f, count: Number(e.target.value) })} className="w-full accent-violet-600" />
            </div>
            <div>
              <label className="label">Yêu cầu thêm (không bắt buộc)</label>
              <textarea className="input min-h-[70px]" placeholder="VD: bài toán thực tế về lãi suất; tránh dùng hình vẽ..." value={f.request} onChange={(e) => setF({ ...f, request: e.target.value })} />
            </div>
            <button className="btn-primary w-full py-3" disabled={!!busy} onClick={generate}>
              ✨ Sinh câu hỏi
            </button>
          </div>
          {drafts.length > 0 && (
            <div className="card space-y-3 p-5">
              <div className="text-sm">
                {drafts.length} câu · <b className="text-sky-700">{good}</b> câu hợp lệ & đối chiếu khớp
                {sel.length ? ` · đã chọn ${sel.length}` : ""}
              </div>
              <button className="btn-ghost w-full" disabled={!!busy} onClick={recheckSelected}>
                🔁 AI giải & đối chiếu lại câu đã chọn
              </button>
              <label className="flex items-start gap-2 text-sm">
                <input type="checkbox" className="mt-0.5 accent-emerald-600" checked={approve} onChange={(e) => setApprove(e.target.checked)} />
                <span>Tôi đã xem và đồng ý duyệt luôn những câu hợp lệ, AI đối chiếu khớp (câu khác vẫn ở trạng thái chờ duyệt).</span>
              </label>
              <button className="btn-primary w-full" disabled={!!busy} onClick={saveBank}>
                💾 Lưu {sel.length ? "câu đã chọn" : "tất cả"} vào ngân hàng
              </button>
              <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
                <div className="mb-2 text-sm font-semibold">Hoặc lưu thành bộ đề mới</div>
                <input className="input mb-2" placeholder="Tên bộ đề" value={set.title} onChange={(e) => setSet({ ...set, title: e.target.value })} />
                <div className="mb-2 grid grid-cols-2 gap-2">
                  <input className="input" placeholder="Mã đề (tự tạo nếu trống)" value={set.code} onChange={(e) => setSet({ ...set, code: e.target.value })} />
                  <input className="input" type="number" min={5} max={300} value={set.duration} onChange={(e) => setSet({ ...set, duration: Number(e.target.value) })} title="Thời gian (phút)" />
                </div>
                <button className="btn-ghost w-full" disabled={!!busy} onClick={saveSet}>
                  📚 Lưu thành bộ đề
                </button>
              </div>
            </div>
          )}
        </div>
        <div>
          {busy && (
            <div className="card mb-4 p-4">
              <div className="mb-2 flex items-center gap-3 text-sm">
                <span className="h-5 w-5 animate-spin rounded-full border-[3px] border-violet-200 border-t-violet-600" />
                {busy}
                {prog && (
                  <span className="ml-auto text-slate-500">
                    {prog[0]}/{prog[1]}
                  </span>
                )}
              </div>
              {prog && <Bar value={prog[0] / Math.max(1, prog[1])} color="bg-violet-500" />}
            </div>
          )}
          {drafts.length ? (
            <DraftList drafts={drafts} setDrafts={setDrafts} selected={sel} setSelected={setSel} />
          ) : (
            !busy && (
              <div className="card p-10 text-center text-sm text-slate-500">
                Chọn chuyên đề, mức độ, loại câu rồi bấm <b>Sinh câu hỏi</b>. Cần cấu hình khoá AI ở <Link className="font-semibold text-violet-600" href="/admin/settings">Cài đặt AI</Link>.
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
}
