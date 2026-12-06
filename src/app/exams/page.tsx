"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/client";
import { Spinner, ErrorBox, Empty } from "@/components/ui";
import { useAuth } from "@/components/Providers";
import { ExamCard, type ExamRow } from "@/components/ExamCard";

type Tab = "free" | "more" | "variants";

export default function ExamsPage() {
  const { user } = useAuth();
  const [list, setList] = useState<(ExamRow & { source?: string })[] | null>(null);
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<Tab>("free");

  const load = useCallback(() => {
    setErr("");
    setList(null);
    api<{ exams: ExamRow[] }>("exams.list")
      .then((r) => setList(r.exams))
      .catch((e) => setErr(e.message));
  }, []);
  useEffect(load, [load, user?.id]);

  const groups = useMemo(() => {
    const all = (list || []).filter((e) => !q || (e.code + " " + e.title).toLowerCase().includes(q.toLowerCase()));
    const byNum = (a: ExamRow, b: ExamRow) => (a.number ?? 9999) - (b.number ?? 9999) || (a.code < b.code ? -1 : 1);
    return {
      free: all.filter((e) => e.guest && !e.parentId).sort(byNum),
      more: all.filter((e) => !e.guest && !e.parentId).sort(byNum),
      variants: all.filter((e) => e.parentId),
    };
  }, [list, q]);
  const shown = groups[tab];

  return (
    <div className="page-enter">
      <div className="relative mb-6 overflow-hidden rounded-3xl p-6 text-white shadow-lg sm:p-8" style={{ background: "linear-gradient(120deg,#4f46e5,#7c3aed 45%,#ec4899)" }}>
        <div className="pointer-events-none absolute -right-6 -top-10 select-none text-[160px] font-black leading-none opacity-10">∑</div>
        <h1 className="text-3xl font-extrabold sm:text-4xl">Kho đề luyện thi</h1>
        <p className="mt-2 max-w-2xl text-white/90">30 đề theo cấu trúc đề thi tốt nghiệp THPT môn Toán 2026 — luyện miễn phí, không cần đăng nhập. Làm xong biết điểm ngay, xem lời giải từng bước và có thể gửi điểm cho thầy/cô.</p>
        {!user && (
          <p className="mt-3 text-sm text-white/80">
            Có tài khoản lớp?{" "}
            <Link href="/login?next=/exams" className="font-bold underline">
              Đăng nhập
            </Link>{" "}
            để lưu tiến độ và làm bài thầy/cô giao.
          </p>
        )}
      </div>
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex flex-wrap gap-1 rounded-2xl bg-white p-1 shadow-sm ring-1 ring-slate-200 dark:bg-slate-900 dark:ring-slate-800">
          {(
            [
              ["free", `🎯 30 đề luyện (${groups.free.length})`],
              ["more", `📌 Đề thầy/cô ra thêm (${groups.more.length})`],
              ["variants", `♾️ Đề tương đương (${groups.variants.length})`],
            ] as [Tab, string][]
          ).map(([k, t]) => (
            <button key={k} onClick={() => setTab(k)} className={`rounded-xl px-3 py-2 text-sm font-semibold transition ${tab === k ? "bg-gradient-to-r from-indigo-600 to-fuchsia-600 text-white shadow" : "text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"}`}>
              {t}
            </button>
          ))}
        </div>
        <input className="input sm:ml-auto sm:w-72" placeholder="🔍 Tìm đề..." value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {err ? (
        <ErrorBox message={err} onRetry={load} />
      ) : !list ? (
        <Spinner label="Đang tải kho đề..." />
      ) : !shown.length ? (
        <Empty title={tab === "variants" ? "Chưa có đề tương đương" : tab === "more" ? (user ? "Chưa có đề thầy/cô ra thêm" : "Đăng nhập để xem đề thầy/cô giao") : "Không có đề phù hợp"}>
          {tab === "variants" ? "Sau khi làm xong một đề, bấm “Tạo đề tương đương” để luyện thêm." : null}
        </Empty>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {shown.map((e, i) => (
            <ExamCard key={e.id} e={e} i={i} loggedIn={!!user} />
          ))}
        </div>
      )}
    </div>
  );
}
