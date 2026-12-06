"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api, fmtDate, fmtDuration, fmtScore } from "@/lib/client";
import { PageHeader, Spinner, NeedLogin, Stat, LineChart, Bar, Empty } from "@/components/ui";
import { MathText } from "@/components/MathText";
import { useAuth, useToast } from "@/components/Providers";

interface Stats {
  examsCount: number;
  practiceCount: number;
  avgScore: number | null;
  bestScore: number | null;
  correctRate: number | null;
  avgTimeSec: number | null;
  progress: { id: string; title: string; at: string; score10: number; mode: string }[];
  topics: { key: string; name: string; total: number; rate: number }[];
  frequentWrong: { source: string; topicName: string; count: number; lastAttemptId: string; index: number; stem: string }[];
}
interface Asg {
  id: string;
  title: string;
  examId: string;
  className: string;
  dueAt?: string;
  done: boolean;
  best: number | null;
}

function shorten(s: string, n = 180) {
  if (s.length <= n) return s;
  let cut = s.slice(0, n);
  if ((cut.match(/\$/g) || []).length % 2) cut = cut.slice(0, cut.lastIndexOf("$"));
  return cut + "…";
}

export default function AccountPage() {
  const { user, loading, refresh } = useAuth();
  const toast = useToast();
  const [stats, setStats] = useState<Stats | null>(null);
  const [asg, setAsg] = useState<{ assignments: Asg[]; classes: { id: string; name: string }[] } | null>(null);
  const [code, setCode] = useState("");
  const [pw, setPw] = useState({ oldPassword: "", newPassword: "", confirm: "" });
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api<{ stats: Stats }>("me.stats").then((r) => setStats(r.stats)).catch((e) => toast(e.message, "error"));
    api("me.assignments").then(setAsg).catch(() => {});
  }, [toast]);
  useEffect(() => {
    if (user) load();
  }, [user, load]);

  if (loading) return <Spinner />;
  if (!user) return <NeedLogin next="/account" />;

  const join = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await api("classes.join", { code });
      toast(`Đã tham gia lớp ${r.class.name}`, "success");
      setCode("");
      await refresh();
      load();
    } catch (e) {
      toast((e as Error).message, "error");
    } finally {
      setBusy(false);
    }
  };

  const changePw = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pw.newPassword !== pw.confirm) return toast("Mật khẩu nhập lại không khớp.", "error");
    try {
      await api("auth.changePassword", { oldPassword: pw.oldPassword, newPassword: pw.newPassword });
      toast("Đã đổi mật khẩu.", "success");
      setPw({ oldPassword: "", newPassword: "", confirm: "" });
    } catch (er) {
      toast((er as Error).message, "error");
    }
  };

  const examProgress = (stats?.progress || []).filter((p) => p.mode === "exam");

  return (
    <div className="page-enter">
      <PageHeader title="Tài khoản" subtitle={`${user.name} · ${user.email} · ${user.role === "teacher" ? "Giáo viên" : "Học sinh"}`} actions={user.role === "teacher" ? <Link href="/admin" className="btn-primary">Vào trang quản trị</Link> : null} />

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="card p-5">
          <h2 className="mb-3 font-bold">Lớp học của tôi</h2>
          {asg?.classes.length ? (
            <ul className="mb-4 space-y-1 text-sm">
              {asg.classes.map((c) => (
                <li key={c.id}>🏫 {c.name}</li>
              ))}
            </ul>
          ) : (
            <p className="mb-4 text-sm text-slate-500">Bạn chưa tham gia lớp nào.</p>
          )}
          <form onSubmit={join} className="flex gap-2">
            <input className="input uppercase" placeholder="Nhập mã lớp" value={code} onChange={(e) => setCode(e.target.value)} required />
            <button className="btn-primary shrink-0" disabled={busy}>
              Tham gia
            </button>
          </form>
        </div>
        <div className="card p-5 lg:col-span-2">
          <h2 className="mb-3 font-bold">Bài được giao</h2>
          {asg?.assignments.length ? (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {asg.assignments.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold">{a.title}</div>
                    <div className="text-xs text-slate-500">
                      {a.className}
                      {a.dueAt ? ` · Hạn ${fmtDate(a.dueAt)}` : ""}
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
            <p className="text-sm text-slate-500">Chưa có bài được giao.</p>
          )}
        </div>
      </div>

      <form onSubmit={changePw} className="card mt-4 grid gap-2 p-5 sm:grid-cols-4 sm:items-end">
        <div className="sm:col-span-4 font-bold">🔑 Đổi mật khẩu</div>
        <input className="input" type="password" placeholder="Mật khẩu hiện tại" value={pw.oldPassword} onChange={(e) => setPw({ ...pw, oldPassword: e.target.value })} required autoComplete="current-password" />
        <input className="input" type="password" placeholder="Mật khẩu mới (≥ 6 ký tự)" minLength={6} value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} required autoComplete="new-password" />
        <input className="input" type="password" placeholder="Nhập lại mật khẩu mới" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} required autoComplete="new-password" />
        <button className="btn-primary">Đổi mật khẩu</button>
      </form>

      <h2 className="mb-3 mt-8 text-lg font-bold">📊 Báo cáo học tập</h2>
      {!stats ? (
        <Spinner />
      ) : !stats.progress.length ? (
        <Empty title="Chưa có dữ liệu">Hoàn thành một đề hoặc một bài luyện để xem thống kê.</Empty>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <Stat label="Đề đã làm" value={stats.examsCount} hint={`${stats.practiceCount} lượt luyện tập`} />
            <Stat label="Điểm trung bình" value={fmtScore(stats.avgScore)} accent="violet" />
            <Stat label="Điểm cao nhất" value={fmtScore(stats.bestScore)} accent="emerald" />
            <Stat label="Tỉ lệ câu đúng" value={stats.correctRate === null ? "—" : `${Math.round(stats.correctRate * 100)}%`} accent="amber" />
            <Stat label="Thời gian TB/bài" value={<span className="text-lg">{stats.avgTimeSec ? fmtDuration(stats.avgTimeSec) : "—"}</span>} accent="rose" />
          </div>
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <div className="card p-5">
              <h3 className="mb-2 font-bold">Tiến bộ điểm số (các đề đã làm)</h3>
              <LineChart data={examProgress.map((p) => ({ label: `${p.title} (${fmtDate(p.at)})`, value: p.score10 }))} />
            </div>
            <div className="card p-5">
              <h3 className="mb-3 font-bold">Kết quả theo chuyên đề</h3>
              <ul className="space-y-3">
                {stats.topics.map((t) => (
                  <li key={t.key}>
                    <div className="mb-1 flex justify-between text-sm">
                      <span>{t.name}</span>
                      <span className="text-slate-500">
                        {Math.round(t.rate * 100)}% · {t.total} câu
                      </span>
                    </div>
                    <Bar value={t.rate} color={t.rate < 0.5 ? "bg-rose-500" : t.rate < 0.75 ? "bg-amber-500" : "bg-emerald-500"} />
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className="card mt-4 p-5">
            <h3 className="mb-3 font-bold">❗ Dạng câu thường sai — xem lại</h3>
            {stats.frequentWrong.length ? (
              <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                {stats.frequentWrong.map((w) => (
                  <li key={w.source} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:gap-4">
                    <div className="min-w-0 flex-1">
                      <div className="text-xs text-slate-500">
                        {w.topicName} · sai {w.count} lần
                      </div>
                      <MathText text={shorten(w.stem)} className="text-sm" />
                    </div>
                    <Link href={`/result?id=${w.lastAttemptId}`} className="btn-ghost shrink-0 px-3 py-1.5 text-xs">
                      Xem lời giải
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-slate-500">Tuyệt vời, chưa có câu sai nào!</p>
            )}
          </div>
        </>
      )}
    </div>
  );
}
