"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { AnimatedTitle } from "@/components/AnimatedTitle";
import { useAuth, useToast } from "@/components/Providers";
import { Stat, Bar } from "@/components/ui";
import { api, fmtScore, fmtDate, getApiUrl, loadConfig } from "@/lib/client";
import { examGradient } from "@/lib/palette";

interface Stats {
  examsCount: number;
  practiceCount: number;
  lastScore: number | null;
  lastTitle: string | null;
  avgScore: number | null;
  correctRate: number | null;
  topics: { key: string; name: string; rate: number; total: number }[];
  weakTopics: { key: string; name: string; rate: number }[];
}
interface Assignment {
  id: string;
  title: string;
  examId: string;
  examTitle: string;
  className: string;
  dueAt?: string;
  done: boolean;
  best: number | null;
}

function Denied() {
  const sp = useSearchParams();
  const toast = useToast();
  useEffect(() => {
    if (sp.get("denied")) toast("Khu vực quản trị chỉ dành cho giáo viên.", "error");
  }, [sp, toast]);
  return null;
}

export default function Home() {
  const { user, loading } = useAuth();
  const [stats, setStats] = useState<Stats | null>(null);
  const [asg, setAsg] = useState<Assignment[]>([]);
  const [topicIds, setTopicIds] = useState<Record<string, string>>({});
  const [exams, setExams] = useState<{ id: string; title: string; number?: number; color?: number; guest?: boolean; parentId?: string; myBest?: number | null }[]>([]);
  useEffect(() => {
    api<{ exams: typeof exams }>("exams.list")
      .then((r) => setExams(r.exams.filter((e) => e.guest && !e.parentId).sort((a, b) => (a.number ?? 999) - (b.number ?? 999))))
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    if (!user) return;
    api<{ stats: Stats }>("me.stats").then((r) => setStats(r.stats)).catch(() => {});
    api<{ assignments: Assignment[] }>("me.assignments").then((r) => setAsg(r.assignments)).catch(() => {});
    api<{ topics: { id: string; key: string }[] }>("topics.list").then((r) => setTopicIds(Object.fromEntries(r.topics.map((t) => [t.key, t.id])))).catch(() => {});
  }, [user]);

  const progress = stats ? Math.min(1, stats.examsCount / 30) : 0;
  const [noServer, setNoServer] = useState(false);
  useEffect(() => {
    loadConfig().then(() => setNoServer(!getApiUrl()));
  }, []);

  return (
    <div className="page-enter">
      <Suspense>
        <Denied />
      </Suspense>
      {noServer && (
        <div className="mb-4 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-900/20 dark:text-amber-200">
          Web chưa được kết nối với máy chủ Apps Script.{" "}
          <Link href="/setup" className="font-semibold underline">
            Mở trang Cài đặt máy chủ
          </Link>{" "}
          để nhập địa chỉ và tạo tài khoản quản trị.
        </div>
      )}
      <section className="hero-bg relative overflow-hidden rounded-[2rem] px-6 py-12 text-center text-white shadow-xl sm:py-16">
        <div className="floaty pointer-events-none absolute left-[6%] top-8 select-none text-6xl font-black opacity-20">∫</div>
        <div className="floaty pointer-events-none absolute right-[8%] top-12 select-none text-7xl font-black opacity-20" style={{ animationDelay: "1.5s" }}>
          π
        </div>
        <div className="floaty pointer-events-none absolute bottom-10 left-[14%] select-none text-5xl font-black opacity-20" style={{ animationDelay: "3s" }}>
          √x
        </div>
        <div className="floaty pointer-events-none absolute bottom-8 right-[16%] select-none text-6xl font-black opacity-20" style={{ animationDelay: "2s" }}>
          Σ
        </div>
        <p className="relative mb-3 text-xs font-bold uppercase tracking-[0.15em] text-white/85 sm:text-sm sm:tracking-[0.25em]">Ôn thi tốt nghiệp THPT môn Toán</p>
        <div className="relative">
          <AnimatedTitle light />
        </div>
        <p className="relative mx-auto mt-4 max-w-2xl text-white/90">30 đề theo cấu trúc 2026 · luyện miễn phí không cần đăng nhập · chấm điểm ngay · lời giải từng bước có hình vẽ · gửi điểm cho thầy/cô qua email.</p>
        <div className="relative mt-7 flex flex-wrap justify-center gap-3">
          <Link href="/exams" className="btn bg-white px-7 py-3 text-base font-extrabold text-indigo-700 shadow-lg hover:scale-[1.03]">
            🚀 Luyện ngay – không cần đăng nhập
          </Link>
          <Link href="/topics" className="btn border border-white/40 bg-white/15 px-6 py-3 text-base text-white backdrop-blur hover:bg-white/25">
            🧭 Luyện theo chuyên đề
          </Link>
          {!user && (
            <Link href="/login" className="btn border border-white/40 bg-white/15 px-6 py-3 text-base text-white backdrop-blur hover:bg-white/25">
              🔑 Đăng nhập lớp học
            </Link>
          )}
        </div>
      </section>

      {exams.length > 0 && (
        <section className="mt-8">
          <div className="mb-3 flex items-end justify-between">
            <h2 className="text-xl font-extrabold">🎯 30 đề luyện miễn phí</h2>
            <Link href="/exams" className="text-sm font-bold text-indigo-600 hover:underline dark:text-indigo-300">
              Xem tất cả →
            </Link>
          </div>
          <div className="grid grid-cols-5 gap-2 sm:grid-cols-6 lg:grid-cols-10">
            {exams.slice(0, 30).map((e) => (
              <Link key={e.id} href={`/exams/view?id=${e.id}`} title={e.title} className="group relative grid aspect-square place-items-center overflow-hidden rounded-2xl text-white shadow-sm transition hover:-translate-y-1 hover:shadow-lg" style={{ background: examGradient(e.color) }}>
                <span className="text-center leading-tight">
                  <span className="block text-[11px] font-semibold uppercase tracking-wide opacity-90">Đề</span>
                  <span className="block text-xl font-black drop-shadow sm:text-3xl">{String(e.number ?? "").padStart(2, "0")}</span>
                </span>
                {e.myBest !== null && e.myBest !== undefined && <span className="absolute bottom-1 rounded-full bg-white/90 px-1.5 text-[10px] font-bold text-slate-800">{fmtScore(e.myBest)}</span>}
              </Link>
            ))}
          </div>
        </section>
      )}


      {!loading && user && (
        <section className="mt-8">
          <h2 className="mb-3 text-lg font-bold">Xin chào, {user.name} 👋</h2>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <Stat label="Số đề đã làm" value={stats?.examsCount ?? "…"} hint={`${stats?.practiceCount ?? 0} lượt luyện chuyên đề`} />
            <Stat label="Điểm gần nhất" value={fmtScore(stats?.lastScore)} hint={stats?.lastTitle || "Chưa có bài"} accent="emerald" />
            <Stat label="Điểm trung bình" value={fmtScore(stats?.avgScore)} hint="Thang điểm 10" accent="violet" />
            <div className="card p-4">
              <div className="text-xs font-medium uppercase tracking-wide text-slate-500">Tiến độ 30 đề</div>
              <div className="mt-2 text-2xl font-bold">{Math.round(progress * 100)}%</div>
              <div className="mt-2">
                <Bar value={progress} />
              </div>
            </div>
          </div>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <div className="card p-5">
              <h3 className="mb-3 font-bold">🎯 Chuyên đề cần cải thiện</h3>
              {stats && stats.topics.length ? (
                <ul className="space-y-3">
                  {stats.topics.slice(0, 4).map((t) => (
                    <li key={t.key}>
                      <div className="mb-1 flex justify-between text-sm">
                        <Link href={topicIds[t.key] ? `/topics/view?id=${topicIds[t.key]}` : "/topics"} className="font-medium hover:text-brand-600">
                          {t.name}
                        </Link>
                        <span className="text-slate-500">{Math.round(t.rate * 100)}%</span>
                      </div>
                      <Bar value={t.rate} color={t.rate < 0.5 ? "bg-rose-500" : t.rate < 0.75 ? "bg-amber-500" : "bg-emerald-500"} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-500">Hãy làm một đề để hệ thống phân tích điểm mạnh, điểm yếu theo chuyên đề.</p>
              )}
            </div>
            <div className="card p-5">
              <h3 className="mb-3 font-bold">📌 Bài được giao</h3>
              {asg.length ? (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {asg.slice(0, 5).map((a) => (
                    <li key={a.id} className="flex items-center justify-between gap-3 py-2.5">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold">{a.title}</div>
                        <div className="text-xs text-slate-500">
                          {a.className}
                          {a.dueAt ? ` · Hạn: ${fmtDate(a.dueAt)}` : ""}
                        </div>
                      </div>
                      {a.done ? (
                        <span className="chip bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300">Đã làm · {fmtScore(a.best)}</span>
                      ) : (
                        <Link href={`/exams/view?id=${a.examId}&assignment=${a.id}`} className="btn-primary px-3 py-1.5 text-xs">
                          Làm bài
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-slate-500">Chưa có bài được giao. Nhập mã lớp ở trang Tài khoản để nhận bài từ giáo viên.</p>
              )}
            </div>
          </div>
        </section>
      )}

      <section className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["📝", "30 đề cấu trúc 2026", "Đáp án được tính bằng máy và kiểm tra độc lập; lời giải từng bước."],
          ["♾️", "Đề tương đương", "Giữ nguyên dạng toán và mức độ, đổi số liệu; mọi câu được xác thực trước khi dùng."],
          ["∫", "Công thức chuẩn đẹp", "Hiển thị bằng KaTeX, không tràn màn hình điện thoại."],
          ["🎵", "Nhạc thư giãn", "Bật nhạc hòa tấu nhẹ nhàng trong lúc ôn bài, có thể tắt bất cứ lúc nào."],
        ].map(([i, t, d], k) => (
          <div key={t} className="card relative overflow-hidden p-5 transition hover:-translate-y-0.5 hover:shadow-md">
            <div className="absolute inset-x-0 top-0 h-1.5" style={{ background: examGradient(k * 7) }} />
            <div className="grid h-11 w-11 place-items-center rounded-xl text-2xl text-white" style={{ background: examGradient(k * 7) }}>
              {i}
            </div>
            <div className="mt-2 font-bold">{t}</div>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{d}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
