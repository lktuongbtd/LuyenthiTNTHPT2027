"use client";
import Link from "next/link";
import { examGradient } from "@/lib/palette";
import { fmtScore } from "@/lib/client";

export interface ExamRow {
  id: string;
  code: string;
  title: string;
  duration: number;
  questionCount: number;
  counts: { mcq: number; tf: number; sa: number };
  parentId?: string;
  ownerOnly: boolean;
  published: boolean;
  guest?: boolean;
  color?: number;
  number?: number;
  myAttempts?: number;
  myBest?: number | null;
  inProgressId?: string | null;
}

export function ExamCard({ e, i = 0, loggedIn }: { e: ExamRow; i?: number; loggedIn: boolean }) {
  return (
    <Link
      href={`/exams/view?id=${e.id}`}
      className="group relative flex animate-fadeUp flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200 transition duration-200 hover:-translate-y-1 hover:shadow-xl dark:bg-slate-900 dark:ring-slate-800"
      style={{ animationDelay: `${Math.min(i, 15) * 30}ms` }}
    >
      <div className="relative h-24 overflow-hidden p-4 text-white" style={{ background: examGradient(e.color) }}>
        <div className="absolute -right-4 -top-6 select-none text-[88px] font-black leading-none opacity-20">{e.number ?? "∑"}</div>
        <div className="absolute bottom-2 right-3 select-none text-2xl opacity-30">∫ √ π Σ</div>
        <div className="relative flex items-center gap-2">
          <span className="rounded-full bg-white/25 px-2.5 py-0.5 font-mono text-xs font-semibold backdrop-blur">{e.code}</span>
          {e.guest && <span className="rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-bold text-slate-800">Luyện tự do</span>}
          {!e.published && <span className="rounded-full bg-black/30 px-2 py-0.5 text-[11px]">Ẩn</span>}
        </div>
        <div className="relative mt-2 text-xl font-extrabold drop-shadow-sm">{e.title}</div>
      </div>
      <div className="flex flex-1 flex-col p-4">
        <p className="text-sm text-slate-500">
          {e.questionCount} câu · {e.duration} phút
        </p>
        <p className="mt-0.5 text-xs text-slate-400">
          {e.counts.mcq} TN · {e.counts.tf} Đúng/Sai · {e.counts.sa} Trả lời ngắn
        </p>
        <div className="mt-3 flex items-center justify-between text-sm">
          {loggedIn && e.myAttempts ? (
            <span className="chip bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">Cao nhất {fmtScore(e.myBest ?? null)}</span>
          ) : (
            <span className="text-slate-400">{loggedIn ? "Chưa làm" : e.guest ? "Không cần đăng nhập" : "Cần đăng nhập"}</span>
          )}
          <span className="font-bold transition group-hover:translate-x-0.5" style={{ color: "inherit" }}>
            <span className="bg-clip-text text-transparent" style={{ backgroundImage: examGradient(e.color) }}>
              {e.inProgressId ? "Tiếp tục →" : "Luyện ngay →"}
            </span>
          </span>
        </div>
      </div>
    </Link>
  );
}
