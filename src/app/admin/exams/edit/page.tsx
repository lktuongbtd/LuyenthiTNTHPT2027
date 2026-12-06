"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/client";
import { PageHeader, Spinner, LevelBadge, Modal } from "@/components/ui";
import { QuestionView } from "@/components/QuestionView";
import { MathText } from "@/components/MathText";
import { useToast } from "@/components/Providers";
import type { ExamItem, Question, BankQuestion, PointsConfig } from "@/lib/types";
import { DEFAULT_POINTS } from "@/lib/types";

interface Tpl {
  id: string;
  title: string;
  topic: string;
  level: string;
  type: "mcq" | "tf" | "sa";
}
const TYPE = { mcq: "TN", tf: "Đ/S", sa: "TLN" };
const rnd = () => Math.floor(Math.random() * 2_000_000_000) + 1;

function ExamBuilder() {
  const id = useSearchParams().get("id") || "new";
  const isNew = id === "new";
  const router = useRouter();
  const toast = useToast();
  const [tpls, setTpls] = useState<Tpl[]>([]);
  const [bank, setBank] = useState<BankQuestion[]>([]);
  const [topics, setTopics] = useState<Record<string, string>>({});
  const [loaded, setLoaded] = useState(isNew);
  const [f, setF] = useState({ code: "", title: "", description: "", duration: 90, published: true, guest: false });
  const [points, setPoints] = useState<PointsConfig>({ ...DEFAULT_POINTS, tf: [...DEFAULT_POINTS.tf] });
  const [items, setItems] = useState<ExamItem[]>([]);
  const [addTpl, setAddTpl] = useState("");
  const [addBank, setAddBank] = useState("");
  const [preview, setPreview] = useState<{ q: Question; i: number } | null>(null);
  const [busy, setBusy] = useState(false);

  const loadBank = useCallback(() => api<{ questions: BankQuestion[] }>("admin.questions.list").then((r) => setBank(r.questions)), []);
  useEffect(() => {
    api<{ templates: Tpl[] }>("admin.templates.list").then((r) => setTpls(r.templates));
    loadBank();
    api<{ topics: { key: string; name: string }[] }>("topics.list").then((r) => setTopics(Object.fromEntries(r.topics.map((t) => [t.key, t.name]))));
    if (!isNew)
      api("admin.exams.get", { id })
        .then(({ exam }) => {
          setF({ code: exam.code, title: exam.title, description: exam.description, duration: exam.duration, published: exam.published, guest: !!exam.guest });
          setPoints(exam.points);
          setItems(exam.items);
          setLoaded(true);
        })
        .catch((e) => toast(e.message, "error"));
  }, [id, isNew, toast, loadBank]);

  const info = (it: ExamItem) => {
    if (it.kind === "tpl") {
      const t = tpls.find((x) => x.id === it.tpl);
      return { title: t?.title || it.tpl, type: t?.type, level: t?.level, topic: t?.topic, bank: false as const };
    }
    const b = bank.find((x) => x.id === it.qid);
    return { title: b ? b.stem : "(câu đã xoá)", type: b?.type, level: b?.level, topic: b?.topic, bank: true as const, verified: b?.verified, check: b?.aiCheck?.status };
  };
  const counts = useMemo(() => {
    const c = { mcq: 0, tf: 0, sa: 0 };
    items.forEach((it) => {
      const t = info(it).type;
      if (t) c[t]++;
    });
    return c;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, tpls, bank]);
  const max = counts.mcq * points.mcq + counts.tf * points.tf[4] + counts.sa * points.sa;

  const move = (i: number, d: number) => {
    const a = [...items];
    const j = i + d;
    if (j < 0 || j >= a.length) return;
    [a[i], a[j]] = [a[j], a[i]];
    setItems(a);
  };
  const showPreview = async (i: number) => {
    try {
      const r = await api<{ question: Question }>("admin.preview", { item: items[i] });
      setPreview({ q: r.question, i });
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };
  const auto = async () => {
    const r = await api<{ items: ExamItem[] }>("admin.exams.auto");
    setItems(r.items);
    toast("Đã sinh 22 câu theo cấu trúc 12 TN + 4 Đ/S + 6 TLN. Bạn có thể đổi số, xem trước, sắp xếp lại.", "success");
  };
  const save = async () => {
    setBusy(true);
    try {
      await api("admin.exams.save", { exam: { ...f, id: isNew ? undefined : id, points, items } });
      toast("Đã lưu đề.", "success");
      router.push("/admin/exams");
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  };

  const pendingIds = items.flatMap((it) => (it.kind === "bank" && !bank.find((b) => b.id === it.qid)?.verified ? [it.qid] : []));
  const approve = async (ids: string[]) => {
    try {
      const r = await api<{ done: string[]; skipped: string[] }>("admin.questions.approve", { ids });
      toast(`Đã duyệt ${r.done.length} câu${r.skipped.length ? `, ${r.skipped.length} câu còn lỗi cần sửa trước` : ""}.`, r.skipped.length ? "info" : "success");
      loadBank();
    } catch (e) {
      toast((e as Error).message, "error");
    }
  };
  const matchedIds = pendingIds.filter((qid) => bank.find((b) => b.id === qid)?.aiCheck?.status === "match");

  if (!loaded) return <Spinner />;
  const verifiedBank = bank.filter((b) => b.verified);
  const grouped = Object.entries(
    tpls.reduce<Record<string, Tpl[]>>((acc, t) => {
      (acc[t.topic] ||= []).push(t);
      return acc;
    }, {}),
  );

  return (
    <div className="page-enter">
      <PageHeader title={isNew ? "Tạo đề mới" : `Sửa đề ${f.code}`} subtitle="Cấu trúc đề thi 2027 chưa chính thức: bạn có thể tự do thay đổi số câu, dạng câu, thời gian và thang điểm." actions={<button className="btn-ghost" onClick={() => router.push("/admin/exams")}>← Danh sách đề</button>} />
      <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
        <div className="space-y-4">
          <div className="card space-y-3 p-5">
            <div>
              <label className="label">Mã đề</label>
              <input className="input" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} placeholder="VD: GK2-12A1" />
            </div>
            <div>
              <label className="label">Tên đề</label>
              <input className="input" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
            </div>
            <div>
              <label className="label">Mô tả</label>
              <textarea className="input min-h-[70px]" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
            </div>
            <div>
              <label className="label">Thời gian (phút)</label>
              <input type="number" min={5} max={300} className="input" value={f.duration} onChange={(e) => setF({ ...f, duration: Number(e.target.value) })} />
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="accent-brand-600" checked={f.published} disabled={pendingIds.length > 0} onChange={(e) => setF({ ...f, published: e.target.checked })} /> Công khai trong Kho đề
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="accent-brand-600" checked={f.guest} onChange={(e) => setF({ ...f, guest: e.target.checked })} /> 🌐 Cho luyện tự do không cần đăng nhập
            </label>
            {pendingIds.length > 0 && (
              <div className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800 dark:bg-amber-900/20 dark:text-amber-200">
                Còn <b>{pendingIds.length}</b> câu chưa xác thực. Học sinh chỉ làm được đề khi mọi câu đã được giáo viên duyệt.
                {matchedIds.length > 0 && (
                  <button className="btn-primary mt-2 w-full py-1.5 text-xs" onClick={() => approve(matchedIds)}>
                    ✓ Duyệt {matchedIds.length} câu AI đối chiếu khớp đáp án
                  </button>
                )}
              </div>
            )}
          </div>
          <div className="card space-y-3 p-5">
            <div className="font-semibold">Thang điểm</div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="label">Mỗi câu TN</label>
                <input type="number" step="0.05" min={0} className="input" value={points.mcq} onChange={(e) => setPoints({ ...points, mcq: Number(e.target.value) })} />
              </div>
              <div>
                <label className="label">Mỗi câu TLN</label>
                <input type="number" step="0.05" min={0} className="input" value={points.sa} onChange={(e) => setPoints({ ...points, sa: Number(e.target.value) })} />
              </div>
            </div>
            <div>
              <label className="label">Câu Đúng/Sai: điểm khi đúng 1 / 2 / 3 / 4 ý</label>
              <div className="grid grid-cols-4 gap-2">
                {[1, 2, 3, 4].map((k) => (
                  <input key={k} type="number" step="0.05" min={0} className="input px-2" value={points.tf[k]} onChange={(e) => setPoints({ ...points, tf: points.tf.map((x, j) => (j === k ? Number(e.target.value) : x)) })} />
                ))}
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 p-3 text-sm dark:bg-slate-800/60">
              {items.length} câu ({counts.mcq} TN · {counts.tf} Đ/S · {counts.sa} TLN) · Tổng điểm tối đa: <b>{Math.round(max * 100) / 100}</b>
            </div>
            <button className="btn-primary w-full py-3" disabled={busy} onClick={save}>
              {busy ? "Đang lưu..." : "💾 Lưu đề"}
            </button>
          </div>
        </div>

        <div className="space-y-4">
          <div className="card space-y-3 p-5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-auto font-semibold">Thêm câu hỏi</span>
              <button className="btn-ghost px-3 py-1.5 text-xs" onClick={auto}>
                ⚡ Sinh nhanh theo cấu trúc 12 – 4 – 6
              </button>
            </div>
            <div className="flex gap-2">
              <select className="input" value={addTpl} onChange={(e) => setAddTpl(e.target.value)}>
                <option value="">— Chọn mẫu câu tự sinh (đã kiểm chứng) —</option>
                {grouped.map(([topic, list]) => (
                  <optgroup key={topic} label={topics[topic] || topic}>
                    {list.map((t) => (
                      <option key={t.id} value={t.id}>
                        [{TYPE[t.type]} · {t.level}] {t.title}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              <button className="btn-primary shrink-0" disabled={!addTpl} onClick={() => setItems([...items, { kind: "tpl", tpl: addTpl, seed: rnd() }])}>
                Thêm
              </button>
            </div>
            <div className="flex gap-2">
              <select className="input" value={addBank} onChange={(e) => setAddBank(e.target.value)}>
                <option value="">— Chọn câu từ ngân hàng (chỉ câu đã xác thực) —</option>
                {verifiedBank.map((b) => (
                  <option key={b.id} value={b.id}>
                    [{TYPE[b.type]} · {b.level}] {b.stem.slice(0, 80)}
                  </option>
                ))}
              </select>
              <button className="btn-primary shrink-0" disabled={!addBank} onClick={() => setItems([...items, { kind: "bank", qid: addBank }])}>
                Thêm
              </button>
            </div>
            {bank.length > verifiedBank.length && <p className="text-xs text-amber-600">Có {bank.length - verifiedBank.length} câu ngân hàng chưa xác thực nên không thể đưa vào đề.</p>}
          </div>

          <div className="card divide-y divide-slate-100 dark:divide-slate-800">
            {!items.length && <p className="p-6 text-center text-sm text-slate-500">Đề chưa có câu nào.</p>}
            {items.map((it, i) => {
              const x = info(it);
              return (
                <div key={i} className="flex flex-col gap-2 p-3 sm:flex-row sm:items-center">
                  <span className="w-12 shrink-0 font-bold text-brand-700 dark:text-brand-300">Câu {i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      {x.type && <span className="chip bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">{TYPE[x.type]}</span>}
                      {x.level && <LevelBadge level={x.level} />}
                      <span className="text-slate-500">{topics[x.topic || ""] || x.topic}</span>
                      <span className={`chip ${x.bank ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"}`}>{x.bank ? "Ngân hàng" : `Tự sinh · seed ${it.kind === "tpl" ? it.seed : ""}`}</span>
                      {x.bank && (x.verified ? <span className="chip bg-emerald-100 text-emerald-700">✓ Đã duyệt</span> : <span className="chip bg-amber-100 text-amber-700">Chưa duyệt</span>)}
                      {x.bank && x.check && <span className={`chip ${x.check === "match" ? "bg-sky-100 text-sky-700" : "bg-rose-100 text-rose-700"}`}>{x.check === "match" ? "AI đối chiếu khớp" : x.check === "mismatch" ? "AI giải ra đáp án khác" : "AI chưa giải được"}</span>}
                    </div>
                    <div className="mt-1 truncate text-sm">{x.bank ? <MathText text={x.title.slice(0, 120)} inline /> : x.title}</div>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-1">
                    <button className="btn-ghost px-2 py-1 text-xs" onClick={() => showPreview(i)}>
                      Xem
                    </button>
                    {it.kind === "bank" && (
                      <Link className="btn-ghost px-2 py-1 text-xs" href={`/admin/questions?edit=${it.qid}`}>
                        Sửa
                      </Link>
                    )}
                    {it.kind === "bank" && !x.verified && (
                      <button className="btn-ghost px-2 py-1 text-xs text-emerald-700" onClick={() => approve([it.qid])}>
                        Duyệt
                      </button>
                    )}
                    {it.kind === "tpl" && (
                      <button className="btn-ghost px-2 py-1 text-xs" title="Đổi số liệu" onClick={() => setItems(items.map((y, j) => (j === i && y.kind === "tpl" ? { ...y, seed: rnd() } : y)))}>
                        🎲 Đổi số
                      </button>
                    )}
                    <button className="btn-ghost px-2 py-1 text-xs" onClick={() => move(i, -1)} aria-label="Lên">
                      ↑
                    </button>
                    <button className="btn-ghost px-2 py-1 text-xs" onClick={() => move(i, 1)} aria-label="Xuống">
                      ↓
                    </button>
                    <button className="btn-ghost px-2 py-1 text-xs text-rose-600" onClick={() => setItems(items.filter((_, j) => j !== i))}>
                      ✕
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <Modal open={!!preview} onClose={() => setPreview(null)} title={`Xem trước câu ${(preview?.i ?? 0) + 1}`} footer={<button className="btn-ghost" onClick={() => setPreview(null)}>Đóng</button>}>
        {preview && <QuestionView q={preview.q} index={preview.i} mode="preview" topicNames={topics} />}
      </Modal>
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<Spinner />}>
      <ExamBuilder />
    </Suspense>
  );
}
