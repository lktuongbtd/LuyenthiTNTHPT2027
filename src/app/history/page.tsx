"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api, fmtDate, fmtDuration, fmtScore } from "@/lib/client";
import { PageHeader, Spinner, ErrorBox, Empty, NeedLogin } from "@/components/ui";
import { useAuth } from "@/components/Providers";
import { guestList, type GuestItem } from "@/lib/guest";
import { examGradient } from "@/lib/palette";

interface Row {
  id: string;
  title: string;
  mode: string;
  status: string;
  startedAt: string;
  submittedAt?: string;
  deadline: string;
  questionCount: number;
  answered: number;
  result: { score10: number; correctCount: number; durationSec: number } | null;
}

export default function HistoryPage() {
  const { user, loading } = useAuth();
  const [list, setList] = useState<Row[] | null>(null);
  const [err, setErr] = useState("");
  const [mode, setMode] = useState("all");
  const load = useCallback(() => {
    setErr("");
    api<{ attempts: Row[] }>("attempts.list")
      .then((r) => setList(r.attempts))
      .catch((e) => setErr(e.message));
  }, []);
  useEffect(() => {
    if (user) load();
  }, [user, load]);
  const [local, setLocal] = useState<GuestItem[]>([]);
  useEffect(() => setLocal(guestList()), []);
  if (loading) return <Spinner />;
  if (!user)
    return (
      <div className="page-enter">
        <PageHeader title="Lịch sử luyện đề" subtitle="Các bài em đã luyện không cần đăng nhập trên máy này." />
        {local.length ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {local.map((a) => (
              <Link key={a.id} href={a.submittedAt ? `/result?id=${a.id}&g=1` : `/attempt?id=${a.id}&g=1`} className="card flex items-center gap-4 overflow-hidden p-0 transition hover:-translate-y-0.5 hover:shadow-md">
                <div className="grid h-20 w-20 shrink-0 place-items-center text-2xl font-black text-white" style={{ background: examGradient(a.color) }}>
                  {a.submittedAt ? String(Math.round((a.score10 ?? 0) * 10) / 10).replace(".", ",") : "▶"}
                </div>
                <div className="min-w-0 py-3 pr-3">
                  <div className="truncate font-semibold">{a.title}</div>
                  <div className="text-xs text-slate-500">{a.submittedAt ? `Nộp lúc ${fmtDate(a.submittedAt)} · xem lời giải →` : `Bắt đầu ${fmtDate(a.startedAt)} · làm tiếp →`}</div>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <Empty title="Chưa có bài luyện nào trên máy này">
            <Link href="/exams" className="font-semibold text-brand-600">
              Vào Kho đề để luyện ngay →
            </Link>
          </Empty>
        )}
        <div className="mt-8">
          <NeedLogin next="/history" />
        </div>
      </div>
    );
  const shown = (list || []).filter((a) => mode === "all" || (mode === "progress" ? a.status === "in_progress" : a.mode === mode));
  return (
    <div className="page-enter">
      <PageHeader title="Lịch sử làm bài" subtitle="Xem lại kết quả, lời giải và tiếp tục những bài chưa hoàn thành." />
      <div className="mb-4 flex flex-wrap gap-2">
        {[
          ["all", "Tất cả"],
          ["exam", "Làm đề"],
          ["practice", "Luyện chuyên đề"],
          ["progress", "Chưa hoàn thành"],
        ].map(([k, t]) => (
          <button key={k} onClick={() => setMode(k)} className={`rounded-lg px-3 py-1.5 text-sm font-medium ${mode === k ? "bg-brand-600 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700"}`}>
            {t}
          </button>
        ))}
      </div>
      {err ? (
        <ErrorBox message={err} onRetry={load} />
      ) : !list ? (
        <Spinner />
      ) : !shown.length ? (
        <Empty title="Chưa có bài làm nào">
          <Link href="/exams" className="font-semibold text-brand-600">
            Vào Kho đề để bắt đầu →
          </Link>
        </Empty>
      ) : (
        <div className="card divide-y divide-slate-100 dark:divide-slate-800">
          {shown.map((a) => (
            <div key={a.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className={`chip ${a.mode === "exam" ? "bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-200" : "bg-violet-50 text-violet-700 dark:bg-violet-900/40 dark:text-violet-200"}`}>{a.mode === "exam" ? "Đề" : "Luyện tập"}</span>
                  <span className="truncate font-semibold">{a.title}</span>
                </div>
                <div className="mt-1 text-xs text-slate-500">
                  {a.status === "submitted" ? `Nộp lúc ${fmtDate(a.submittedAt)} · ${a.result!.correctCount}/${a.questionCount} câu đúng · ${fmtDuration(a.result!.durationSec)}` : `Bắt đầu ${fmtDate(a.startedAt)} · Đã làm ${a.answered}/${a.questionCount} câu · Hết hạn ${fmtDate(a.deadline)}`}
                </div>
              </div>
              {a.status === "submitted" ? (
                <Link href={`/result?id=${a.id}`} className="flex items-center gap-3">
                  <span className="text-2xl font-bold text-brand-700 dark:text-brand-300">{fmtScore(a.result!.score10)}</span>
                  <span className="btn-ghost px-3 py-1.5 text-xs">Xem lời giải</span>
                </Link>
              ) : (
                <Link href={`/attempt?id=${a.id}`} className="btn-primary px-4 py-2 text-sm">
                  Tiếp tục làm
                </Link>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
