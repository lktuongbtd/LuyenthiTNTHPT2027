"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { api, fileToBase64 } from "@/lib/client";
import { PageHeader, Bar } from "@/components/ui";
import { useToast } from "@/components/Providers";
import { DraftList, withIds, inBatches, draftPayload, draftIssues, recheck, type Draft } from "@/components/DraftList";

const MAX_BYTES = 18 * 1024 * 1024;
const PART = { mcq: "I", tf: "II", sa: "III" } as const;

/** Tách PDF thành các phần nhỏ (mỗi phần vài trang) ngay trên trình duyệt */
async function splitPdf(file: File, pagesPer: number): Promise<{ data: string; from: number; to: number; pages: number }[]> {
  const { PDFDocument } = await import("pdf-lib");
  const src = await PDFDocument.load(await file.arrayBuffer(), { ignoreEncryption: true });
  const n = src.getPageCount();
  const out: { data: string; from: number; to: number; pages: number }[] = [];
  for (let s = 0; s < n; s += pagesPer) {
    const doc = await PDFDocument.create();
    const idx = Array.from({ length: Math.min(pagesPer, n - s) }, (_, i) => s + i);
    (await doc.copyPages(src, idx)).forEach((p) => doc.addPage(p));
    const bytes = await doc.save();
    out.push({ data: await fileToBase64(new Blob([bytes], { type: "application/pdf" })), from: s + 1, to: s + idx.length, pages: n });
  }
  return out;
}

function applyKey(drafts: Draft[], keys: { part: string; number: number; answer: string }[]): [Draft[], number] {
  let n = 0;
  const byType: Record<string, number> = { mcq: 0, tf: 0, sa: 0 };
  const res = drafts.map((d) => {
    byType[d.type]++;
    const num = d.number ?? byType[d.type];
    const k = keys.find((x) => String(x.part).toUpperCase() === PART[d.type] && Number(x.number) === num);
    if (!k) return d;
    const a = String(k.answer).trim();
    let nd = d;
    if (d.type === "mcq" && d.answer === undefined && /^[A-D]$/i.test(a)) nd = { ...d, answer: "ABCD".indexOf(a.toUpperCase()) };
    else if (d.type === "tf" && !d.tfAnswers && /^[ĐDS]{4}$/i.test(a.replace(/\s/g, ""))) nd = { ...d, tfAnswers: a.replace(/\s/g, "").toUpperCase().split("").map((c) => c !== "S") };
    else if (d.type === "sa" && d.saAnswer === undefined && isFinite(Number(a.replace(",", ".")))) nd = { ...d, saAnswer: Number(a.replace(",", ".")), saDecimals: a.includes(",") || a.includes(".") ? a.split(/[,.]/)[1].length : 0 };
    if (nd !== d) n++;
    return recheck(nd);
  });
  return [res, n];
}

export default function PdfPage() {
  const toast = useToast();
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [pagesPer, setPagesPer] = useState(2);
  const [useKey, setUseKey] = useState(true);
  const [orig, setOrig] = useState<Draft[]>([]);
  const [sim, setSim] = useState<Draft[]>([]);
  const [selO, setSelO] = useState<string[]>([]);
  const [selS, setSelS] = useState<string[]>([]);
  const [tab, setTab] = useState<"orig" | "sim">("orig");
  const [busy, setBusy] = useState("");
  const [prog, setProg] = useState<[number, number] | null>(null);
  const [approve, setApprove] = useState(false);
  const [meta, setMeta] = useState({ title: "", code: "", duration: 90 });

  const run = async (label: string, fn: () => Promise<void>) => {
    setBusy(label);
    try {
      await fn();
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy("");
      setProg(null);
    }
  };

  const recognize = () =>
    run("AI đang đọc đề...", async () => {
      if (!file) throw new Error("Hãy chọn tệp đề thi (PDF hoặc ảnh).");
      if (file.size > 60 * 1024 * 1024) throw new Error("Tệp quá lớn (tối đa 60 MB).");
      let parts: { data: string; mime: string; note: string }[];
      if (file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf")) {
        const chunks = await splitPdf(file, pagesPer);
        if (chunks.some((c) => c.data.length * 0.75 > MAX_BYTES)) throw new Error("Có phần PDF vượt 18 MB. Hãy giảm số trang mỗi lần gửi.");
        parts = chunks.map((c) => ({ data: c.data, mime: "application/pdf", note: `trang ${c.from}–${c.to} trên tổng ${c.pages} trang` }));
      } else {
        if (file.size > MAX_BYTES) throw new Error("Ảnh quá lớn (tối đa 18 MB).");
        parts = [{ data: await fileToBase64(file), mime: file.type || "image/png", note: "ảnh chụp đề" }];
      }
      setProg([0, parts.length]);
      let all: Draft[] = [];
      for (let i = 0; i < parts.length; i++) {
        setBusy(`AI đang đọc ${parts[i].note}...`);
        const r = await api<{ questions: Draft[] }>("ai.extract", { data: parts[i].data, mime: parts[i].mime, note: parts[i].note }, { timeoutMs: 330000 });
        all = [...all, ...withIds(r.questions)];
        setProg([i + 1, parts.length]);
      }
      if (useKey && file.size <= MAX_BYTES && all.some((d) => d.errors.includes("Chưa có đáp án"))) {
        setBusy("AI đang tìm bảng đáp án...");
        const r = await api<{ answers: { part: string; number: number; answer: string }[] }>("ai.answerKey", { data: await fileToBase64(file), mime: file.type || "application/pdf" }, { timeoutMs: 330000 });
        const [merged, n] = applyKey(all, r.answers);
        all = merged;
        if (n) toast(`Đã ghép ${n} đáp án từ bảng đáp án trong đề.`, "info");
      }
      setOrig(all);
      setSelO([]);
      setTab("orig");
      if (!meta.title) setMeta({ ...meta, title: file.name.replace(/\.[^.]+$/, "") });
      toast(`Nhận dạng được ${all.length} câu. Hãy kiểm tra lại từng câu.`, "success");
    });

  const pick = (list: Draft[], sel: string[]) => (sel.length ? list.filter((d) => sel.includes(d._id!)) : list);

  const solveOrig = () =>
    run("AI đang viết lời giải và điền đáp án còn thiếu...", async () => {
      const list = pick(orig, selO).filter((d) => !d.solution || d.errors.length);
      if (!list.length) throw new Error("Các câu đã có đủ đáp án và lời giải.");
      const done = await inBatches(list, 4, async (b) => withIds((await api<{ questions: Draft[] }>("ai.solutions", { questions: b.map(draftPayload) }, { timeoutMs: 330000 })).questions).map((d, i) => ({ ...d, _id: b[i]._id })), (a, t) => setProg([a, t]));
      setOrig(orig.map((d) => done.find((x) => x._id === d._id) || d));
    });

  const checkList = (which: "orig" | "sim") =>
    run("AI đang giải độc lập để đối chiếu đáp án...", async () => {
      const list = which === "orig" ? pick(orig, selO) : pick(sim, selS);
      const done = await inBatches(
        list,
        4,
        async (b) => {
          const r = await api<{ checks: Draft["aiCheck"][] }>("ai.check", { questions: b.map(draftPayload) }, { timeoutMs: 330000 });
          return b.map((d, i) => ({ ...d, aiCheck: r.checks[i] }));
        },
        (a, t) => setProg([a, t]),
      );
      const merge = (arr: Draft[]) => arr.map((d) => done.find((x) => x._id === d._id) || d);
      if (which === "orig") setOrig(merge(orig));
      else setSim(merge(sim));
    });

  const makeSimilar = () =>
    run("AI đang sinh câu tương tự...", async () => {
      const src = pick(orig, selO);
      if (!src.length) throw new Error("Chưa có câu gốc.");
      const made = await inBatches(
        src,
        3,
        async (b, off) => withIds((await api<{ questions: Draft[] }>("ai.similar", { questions: b.map(draftPayload) }, { timeoutMs: 330000 })).questions.map((q) => ({ ...q, sourceIndex: orig.indexOf(src[off + (q.sourceIndex ?? 0)]) }))),
        (a, t) => setProg([a, t]),
      );
      setBusy("AI đang giải độc lập các câu mới để đối chiếu...");
      const checked = await inBatches(
        made,
        4,
        async (b) => {
          const r = await api<{ checks: Draft["aiCheck"][] }>("ai.check", { questions: b.map(draftPayload) }, { timeoutMs: 330000 });
          return b.map((d, i) => ({ ...d, aiCheck: r.checks[i] }));
        },
        (a, t) => setProg([a, t]),
      );
      setSim(checked);
      setSelS([]);
      setTab("sim");
      toast(`Đã sinh ${checked.length} câu tương tự, ${checked.filter((d) => d.aiCheck?.status === "match").length} câu đối chiếu khớp.`, "success");
    });

  const save = (which: "orig" | "sim") =>
    run("Đang lưu bộ đề...", async () => {
      const list = which === "orig" ? pick(orig, selO) : pick(sim, selS);
      if (!list.length) throw new Error("Không có câu để lưu.");
      const title = (meta.title || "Bộ đề") + (which === "sim" ? " – Đề tương tự" : " – Đề gốc");
      const r = await api("admin.saveSet", { title, code: meta.code ? meta.code + (which === "sim" ? "-TT" : "") : "", duration: meta.duration, origin: "pdf", approveMatched: approve, questions: list.map(draftPayload), description: `Bộ đề ${which === "sim" ? "tương tự sinh bằng AI từ" : "nhận dạng từ"} tệp ${file?.name || "PDF"}.` });
      toast(`Đã lưu bộ đề ${r.exam.code} (${list.length} câu). Duyệt các câu rồi công khai.`, "success");
      router.push(`/admin/exams/edit?id=${r.exam.id}`);
    });

  const stats = (l: Draft[]) => ({ n: l.length, ok: l.filter((d) => !draftIssues(d).length).length, match: l.filter((d) => d.aiCheck?.status === "match").length });
  const so = stats(orig),
    ss = stats(sim);
  const cur = tab === "orig" ? orig : sim;

  return (
    <div className="page-enter">
      <PageHeader title="Nhận dạng đề từ PDF & sinh đề tương tự" subtitle="AI đọc đề (PDF hoặc ảnh), trích từng câu với công thức LaTeX; giáo viên kiểm tra, AI sinh câu tương tự và tự giải đối chiếu; lưu lại thành bộ đề mới để duyệt và công khai." />
      <div className="grid gap-6 lg:grid-cols-[340px_1fr]">
        <div className="space-y-4 lg:sticky lg:top-20 lg:self-start">
          <div className="card space-y-3 p-5">
            <div className="font-semibold">1. Chọn tệp đề</div>
            <input ref={fileRef} type="file" accept="application/pdf,image/png,image/jpeg,image/webp" className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-violet-600 file:px-3 file:py-2 file:text-white" onChange={(e) => setFile(e.target.files?.[0] || null)} />
            {file && (
              <p className="text-xs text-slate-500">
                {file.name} · {(file.size / 1024 / 1024).toFixed(2)} MB
              </p>
            )}
            <div>
              <label className="label">Số trang mỗi lần gửi AI: {pagesPer}</label>
              <input type="range" min={1} max={6} value={pagesPer} onChange={(e) => setPagesPer(Number(e.target.value))} className="w-full accent-violet-600" />
              <p className="text-xs text-slate-500">Ít trang mỗi lần giúp tránh quá thời gian của Apps Script; câu nằm vắt qua hai phần có thể cần sửa tay.</p>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="accent-violet-600" checked={useKey} onChange={(e) => setUseKey(e.target.checked)} /> Tìm và ghép bảng đáp án trong đề (nếu có)
            </label>
            <button className="btn-primary w-full py-3" disabled={!!busy || !file} onClick={recognize}>
              📄 Nhận dạng đề
            </button>
          </div>
          {orig.length > 0 && (
            <div className="card space-y-2 p-5">
              <div className="font-semibold">2. Kiểm tra đề gốc</div>
              <p className="text-xs text-slate-500">
                {so.n} câu · {so.ok} câu đủ đáp án & hợp lệ · {so.match} câu đối chiếu khớp{selO.length ? ` · chọn ${selO.length}` : ""}
              </p>
              <button className="btn-ghost w-full" disabled={!!busy} onClick={solveOrig}>
                ✍️ AI viết lời giải / điền đáp án thiếu
              </button>
              <button className="btn-ghost w-full" disabled={!!busy} onClick={() => checkList("orig")}>
                🔁 AI giải & đối chiếu đề gốc
              </button>
              <div className="pt-2 font-semibold">3. Sinh đề tương tự</div>
              <button className="btn-primary w-full" disabled={!!busy} onClick={makeSimilar}>
                ♾️ Sinh câu tương tự {selO.length ? `(${selO.length} câu đã chọn)` : `(tất cả ${so.n} câu)`}
              </button>
            </div>
          )}
          {(orig.length > 0 || sim.length > 0) && (
            <div className="card space-y-2 p-5">
              <div className="font-semibold">4. Lưu thành bộ đề</div>
              <input className="input" placeholder="Tên bộ đề" value={meta.title} onChange={(e) => setMeta({ ...meta, title: e.target.value })} />
              <div className="grid grid-cols-2 gap-2">
                <input className="input" placeholder="Mã đề (tuỳ chọn)" value={meta.code} onChange={(e) => setMeta({ ...meta, code: e.target.value })} />
                <input className="input" type="number" min={5} max={300} value={meta.duration} onChange={(e) => setMeta({ ...meta, duration: Number(e.target.value) })} title="Thời gian (phút)" />
              </div>
              <label className="flex items-start gap-2 text-xs">
                <input type="checkbox" className="mt-0.5 accent-emerald-600" checked={approve} onChange={(e) => setApprove(e.target.checked)} />
                <span>Tôi đã xem và đồng ý duyệt luôn các câu hợp lệ, AI đối chiếu khớp. Câu còn lại chờ duyệt.</span>
              </label>
              {orig.length > 0 && (
                <button className="btn-ghost w-full" disabled={!!busy} onClick={() => save("orig")}>
                  💾 Lưu đề gốc ({selO.length || so.n} câu)
                </button>
              )}
              {sim.length > 0 && (
                <button className="btn-primary w-full" disabled={!!busy} onClick={() => save("sim")}>
                  💾 Lưu đề tương tự thành bộ đề mới ({selS.length || ss.n} câu)
                </button>
              )}
              <p className="text-xs text-slate-500">Bộ đề lưu ở trạng thái ẩn. Học sinh chỉ làm được sau khi mọi câu được duyệt và đề được công khai.</p>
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
          {(orig.length > 0 || sim.length > 0) && (
            <div className="mb-4 flex gap-1">
              <button onClick={() => setTab("orig")} className={`rounded-lg px-3 py-1.5 text-sm font-medium ${tab === "orig" ? "bg-violet-600 text-white" : "bg-white ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-700"}`}>
                Đề gốc ({so.n})
              </button>
              <button onClick={() => setTab("sim")} className={`rounded-lg px-3 py-1.5 text-sm font-medium ${tab === "sim" ? "bg-violet-600 text-white" : "bg-white ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-700"}`}>
                Đề tương tự ({ss.n})
              </button>
              {tab === "sim" && sim.length > 0 && (
                <button className="btn-ghost ml-auto px-3 py-1.5 text-xs" disabled={!!busy} onClick={() => checkList("sim")}>
                  🔁 Đối chiếu lại
                </button>
              )}
            </div>
          )}
          {cur.length ? (
            tab === "orig" ? (
              <DraftList drafts={orig} setDrafts={setOrig} selected={selO} setSelected={setSelO} labelOf={(d) => (d.number ? `Câu ${d.number} (phần ${PART[d.type]})` : "")} />
            ) : (
              <DraftList drafts={sim} setDrafts={setSim} selected={selS} setSelected={setSelS} labelOf={(d) => (d.sourceIndex !== undefined ? `Tương tự câu gốc #${d.sourceIndex + 1}` : "")} />
            )
          ) : (
            !busy && (
              <div className="card p-10 text-center text-sm text-slate-500">
                {tab === "sim" && orig.length ? (
                  "Chưa có câu tương tự. Bấm “Sinh câu tương tự” ở cột bên trái."
                ) : (
                  <>
                    Chọn tệp PDF/ảnh đề thi rồi bấm <b>Nhận dạng đề</b>. Cần cấu hình khoá AI ở{" "}
                    <Link className="font-semibold text-violet-600" href="/admin/settings">
                      Cài đặt AI
                    </Link>
                    .
                  </>
                )}
              </div>
            )
          )}
        </div>
      </div>
    </div>
  );
}
