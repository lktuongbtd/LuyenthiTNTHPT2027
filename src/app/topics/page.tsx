"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client";
import { PageHeader, Spinner, ErrorBox, Bar, LevelBadge } from "@/components/ui";
import { useAuth } from "@/components/Providers";

interface T {
  id: string;
  key: string;
  name: string;
  summary: string;
  levels: string[];
  templateCount: number;
  bankCount: number;
  progress: { answered: number; rate: number | null };
}

export default function TopicsPage() {
  const { user } = useAuth();
  const [list, setList] = useState<T[] | null>(null);
  const [err, setErr] = useState("");
  const load = useCallback(() => {
    setErr("");
    api<{ topics: T[] }>("topics.list")
      .then((r) => setList(r.topics))
      .catch((e) => setErr(e.message));
  }, []);
  useEffect(load, [load, user?.id]);
  return (
    <div className="page-enter">
      <PageHeader title="Luyện theo chuyên đề" subtitle="Kiến thức trọng tâm, công thức cần nhớ, ví dụ mẫu và câu hỏi luyện tập theo mức độ." />
      {err ? (
        <ErrorBox message={err} onRetry={load} />
      ) : !list ? (
        <Spinner />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {list.map((t, i) => (
            <Link key={t.id} href={`/topics/view?id=${t.id}`} className="card group animate-fadeUp p-5 transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md" style={{ animationDelay: `${i * 40}ms` }}>
              <div className="flex items-start gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-violet-500 font-bold text-white">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <h3 className="font-bold group-hover:text-brand-700 dark:group-hover:text-brand-300">{t.name}</h3>
                  <p className="mt-1 line-clamp-2 text-sm text-slate-500">{t.summary}</p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    {t.levels.map((l) => (
                      <LevelBadge key={l} level={l} />
                    ))}
                  </div>
                  <div className="mt-3 text-xs text-slate-500">
                    {t.templateCount} dạng toán tự sinh{t.bankCount ? ` · ${t.bankCount} câu ngân hàng` : ""}
                    {user && (t.progress.rate !== null ? ` · Đã làm ${t.progress.answered} câu, đạt ${Math.round(t.progress.rate * 100)}%` : " · Chưa luyện")}
                  </div>
                  {user && t.progress.rate !== null && (
                    <div className="mt-2">
                      <Bar value={t.progress.rate} color={t.progress.rate < 0.5 ? "bg-rose-500" : t.progress.rate < 0.75 ? "bg-amber-500" : "bg-emerald-500"} />
                    </div>
                  )}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
