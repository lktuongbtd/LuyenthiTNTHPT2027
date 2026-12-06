"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { api } from "@/lib/client";
import { Spinner, ErrorBox, LevelBadge } from "@/components/ui";
import { MathText } from "@/components/MathText";
import { useAuth, useToast } from "@/components/Providers";
import type { Topic, Level } from "@/lib/types";

const ALL: Level[] = ["NB", "TH", "VD", "VDC"];

function TopicDetail() {
  const id = useSearchParams().get("id") || "";
  const router = useRouter();
  const { user } = useAuth();
  const toast = useToast();
  const [d, setD] = useState<{ topic: Topic; templates: { id: string; title: string; level: string; type: string }[]; bankCount: number } | null>(null);
  const [err, setErr] = useState("");
  const [levels, setLevels] = useState<Level[]>([]);
  const [count, setCount] = useState(10);
  const [busy, setBusy] = useState(false);
  const [showEx, setShowEx] = useState<Record<number, boolean>>({});

  useEffect(() => {
    api("topics.get", { id })
      .then((r) => {
        setD(r);
        setLevels(r.topic.levels);
      })
      .catch((e) => setErr(e.message));
  }, [id]);

  const start = async () => {
    if (!user) return router.push(`/login?next=${encodeURIComponent("/topics/view?id=" + id)}`);
    if (!levels.length) return toast("Hãy chọn ít nhất một mức độ.", "error");
    setBusy(true);
    try {
      const r = await api("attempts.create", { topicId: id, levels, count });
      router.push(`/attempt?id=${r.attempt.id}`);
    } catch (e) {
      toast((e as Error).message, "error");
      setBusy(false);
    }
  };

  if (err) return <ErrorBox message={err} />;
  if (!d) return <Spinner />;
  const t = d.topic;
  const available = ALL.filter((l) => t.levels.includes(l));
  const levelHas = (l: Level) => d.templates.some((x) => x.level === l) || d.bankCount > 0;

  return (
    <div className="page-enter grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-4">
        <Link href="/topics" className="text-sm text-slate-500 hover:text-brand-600">
          ← Chuyên đề
        </Link>
        <div className="card p-6">
          <h1 className="text-2xl font-bold">{t.name}</h1>
          <p className="mt-2 text-slate-600 dark:text-slate-300">{t.summary}</p>
        </div>
        {t.keyPoints.length > 0 && (
          <section className="card p-6">
            <h2 className="mb-3 text-lg font-bold">📌 Kiến thức trọng tâm</h2>
            <ul className="space-y-2">
              {t.keyPoints.map((k, i) => (
                <li key={i} className="flex gap-2">
                  <span className="mt-1 text-brand-600">•</span>
                  <MathText text={k} className="flex-1" />
                </li>
              ))}
            </ul>
          </section>
        )}
        {t.formulas.length > 0 && (
          <section className="card p-6">
            <h2 className="mb-3 text-lg font-bold">🧮 Công thức cần nhớ</h2>
            <div className="grid gap-2">
              {t.formulas.map((f, i) => (
                <div key={i} className="rounded-xl bg-brand-50/60 px-4 py-3 dark:bg-brand-900/15">
                  <MathText text={f} />
                </div>
              ))}
            </div>
          </section>
        )}
        {t.examples.length > 0 && (
          <section className="card p-6">
            <h2 className="mb-3 text-lg font-bold">✍️ Ví dụ mẫu</h2>
            <div className="space-y-4">
              {t.examples.map((ex, i) => (
                <div key={i} className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
                  <div className="mb-1 text-sm font-semibold text-brand-700 dark:text-brand-300">Ví dụ {i + 1}</div>
                  <MathText text={ex.problem} />
                  <button className="mt-2 text-sm font-semibold text-brand-600 hover:underline" onClick={() => setShowEx({ ...showEx, [i]: !showEx[i] })}>
                    {showEx[i] ? "▾ Ẩn lời giải" : "▸ Xem lời giải"}
                  </button>
                  {showEx[i] && (
                    <div className="mt-2 rounded-lg bg-slate-50 p-3 dark:bg-slate-800/60">
                      <MathText text={ex.solution} />
                    </div>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}
        {d.templates.length > 0 && (
          <section className="card p-6">
            <h2 className="mb-3 text-lg font-bold">🗂️ Các dạng toán trong chuyên đề</h2>
            <ul className="grid gap-2 sm:grid-cols-2">
              {d.templates.map((x) => (
                <li key={x.id} className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm dark:bg-slate-800/50">
                  <span>{x.title}</span>
                  <LevelBadge level={x.level} />
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      <aside>
        <div className="card p-5 lg:sticky lg:top-20">
          <h2 className="mb-3 font-bold">🎯 Luyện tập</h2>
          <div className="label">Mức độ</div>
          <div className="mb-4 grid grid-cols-2 gap-2">
            {available.map((l) => (
              <label key={l} className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-sm ${levels.includes(l) ? "border-brand-500 bg-brand-50 dark:bg-brand-900/30" : "border-slate-200 dark:border-slate-700"} ${!levelHas(l) ? "opacity-50" : ""}`}>
                <input type="checkbox" className="accent-brand-600" checked={levels.includes(l)} onChange={(e) => setLevels(e.target.checked ? [...levels, l] : levels.filter((x) => x !== l))} />
                <LevelBadge level={l} />
              </label>
            ))}
          </div>
          <label className="label" htmlFor="count">
            Số câu: {count}
          </label>
          <input id="count" type="range" min={5} max={20} value={count} onChange={(e) => setCount(Number(e.target.value))} className="mb-4 w-full accent-brand-600" />
          <p className="mb-4 text-xs text-slate-500">Thời gian gợi ý: {count * 3} phút. Mỗi lượt luyện sinh bộ câu mới với số liệu khác nhau.</p>
          <button className="btn-primary w-full py-3" disabled={busy} onClick={start}>
            {busy ? "Đang tạo bài luyện..." : "Bắt đầu luyện tập"}
          </button>
        </div>
      </aside>
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<Spinner />}>
      <TopicDetail />
    </Suspense>
  );
}
