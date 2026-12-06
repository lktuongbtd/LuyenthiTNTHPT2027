"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { api, fmtDate, fmtScore, downloadCsv } from "@/lib/client";
import { PageHeader, Spinner, Stat, Bar } from "@/components/ui";
import { MathText } from "@/components/MathText";
import { useToast } from "@/components/Providers";

interface Agg {
  count: number;
  avg: number;
  best: number;
  worst: number;
  correctRate: number;
}
interface Report {
  summary: Agg;
  rows: { attemptId: string; student: string; classes: string; title: string; mode: string; score10: number; correct: number; total: number; durationMin: number; submittedAt: string }[];
  byStudent: (Agg & { id: string; student: string; email: string; classes: string })[];
  byExam: (Agg & { id: string; title: string })[];
  byClass: (Agg & { id: string; name: string })[];
  byTopic: { key: string; name: string; total: number; correct: number; rate: number }[];
  frequentWrong: { key: string; topicName: string; stem: string; wrong: number; total: number; wrongRate: number }[];
}

function Reports() {
  const sp = useSearchParams();
  const toast = useToast();
  const [f, setF] = useState({ classId: "", examId: "", userId: sp.get("userId") || "", mode: "" });
  const [r, setR] = useState<Report | null>(null);
  const [opts, setOpts] = useState<{ classes: { id: string; name: string }[]; exams: { id: string; code: string; title: string; ownerOnly: boolean }[]; users: { id: string; name: string; role: string }[] }>({ classes: [], exams: [], users: [] });
  const [tab, setTab] = useState<"student" | "class" | "exam" | "topic" | "wrong" | "rows">("student");

  useEffect(() => {
    Promise.all([api("admin.classes.list"), api("admin.exams.list"), api("admin.users.list")]).then(([c, e, u]) => setOpts({ classes: c.classes, exams: e.exams.filter((x: { ownerOnly: boolean }) => !x.ownerOnly), users: u.users.filter((x: { role: string }) => x.role === "student") }));
  }, []);
  const fk = JSON.stringify(f);
  const load = useCallback(() => {
    setR(null);
    api<{ report: Report }>("admin.reports", JSON.parse(fk))
      .then((x) => setR(x.report))
      .catch((e) => toast(e.message, "error"));
  }, [fk, toast]);
  useEffect(load, [load]);

  const csv = (type: string) => {
    if (!r) return;
    const day = new Date().toISOString().slice(0, 10);
    if (type === "students") downloadCsv(`bao-cao-hoc-sinh-${day}.csv`, ["Học sinh", "Email", "Lớp", "Số bài", "Điểm TB (thang 10)", "Cao nhất", "Thấp nhất", "Tỉ lệ đúng"], r.byStudent.map((s) => [s.student, s.email, s.classes, s.count, s.avg, s.best, s.worst, s.correctRate]));
    else if (type === "exams") downloadCsv(`bao-cao-de-${day}.csv`, ["Đề/Bài luyện", "Số lượt", "Điểm TB", "Cao nhất", "Thấp nhất", "Tỉ lệ đúng"], r.byExam.map((s) => [s.title, s.count, s.avg, s.best, s.worst, s.correctRate]));
    else if (type === "topics") downloadCsv(`bao-cao-chuyen-de-${day}.csv`, ["Chuyên đề", "Số câu đã làm", "Số câu đúng", "Tỉ lệ điểm đạt"], r.byTopic.map((t) => [t.name, t.total, t.correct, t.rate]));
    else
      downloadCsv(
        `bao-cao-luot-lam-${day}.csv`,
        ["Học sinh", "Lớp", "Đề/Bài luyện", "Hình thức", "Điểm (thang 10)", "Đúng", "Tổng câu", "Thời gian (phút)", "Nộp lúc"],
        r.rows.map((x) => [x.student, x.classes, x.title, x.mode === "exam" ? "Làm đề" : "Luyện tập", x.score10, x.correct, x.total, x.durationMin, new Date(x.submittedAt).toLocaleString("vi-VN")]),
      );
  };

  return (
    <div className="page-enter">
      <PageHeader
        title="Báo cáo kết quả"
        subtitle="Lọc theo lớp, đề, học sinh. Xuất CSV (UTF-8) mở trực tiếp bằng Excel."
        actions={
          <>
            <button className="btn-ghost" onClick={() => csv("attempts")}>
              ⬇ CSV lượt làm bài
            </button>
            <button className="btn-ghost" onClick={() => csv("students")}>
              ⬇ CSV theo học sinh
            </button>
            <button className="btn-ghost" onClick={() => csv("exams")}>
              ⬇ CSV theo đề
            </button>
            <button className="btn-ghost" onClick={() => csv("topics")}>
              ⬇ CSV theo chuyên đề
            </button>
          </>
        }
      />
      <div className="mb-4 grid gap-2 sm:grid-cols-4">
        <select className="input" value={f.classId} onChange={(e) => setF({ ...f, classId: e.target.value })}>
          <option value="">Tất cả lớp</option>
          {opts.classes.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select className="input" value={f.examId} onChange={(e) => setF({ ...f, examId: e.target.value })}>
          <option value="">Tất cả đề</option>
          {opts.exams.map((e) => (
            <option key={e.id} value={e.id}>
              {e.code} · {e.title}
            </option>
          ))}
        </select>
        <select className="input" value={f.userId} onChange={(e) => setF({ ...f, userId: e.target.value })}>
          <option value="">Tất cả học sinh</option>
          {opts.users.map((u) => (
            <option key={u.id} value={u.id}>
              {u.name}
            </option>
          ))}
        </select>
        <select className="input" value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value })}>
          <option value="">Làm đề + luyện tập</option>
          <option value="exam">Chỉ làm đề</option>
          <option value="practice">Chỉ luyện tập</option>
        </select>
      </div>
      {!r ? (
        <Spinner />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <Stat label="Lượt làm bài" value={r.summary.count} />
            <Stat label="Điểm trung bình" value={fmtScore(r.summary.count ? r.summary.avg : null)} accent="violet" />
            <Stat label="Cao nhất" value={fmtScore(r.summary.count ? r.summary.best : null)} accent="emerald" />
            <Stat label="Thấp nhất" value={fmtScore(r.summary.count ? r.summary.worst : null)} accent="rose" />
            <Stat label="Tỉ lệ câu đúng" value={`${Math.round(r.summary.correctRate * 100)}%`} accent="amber" />
          </div>
          <div className="my-4 flex flex-wrap gap-1">
            {(
              [
                ["student", "Theo học sinh"],
                ["class", "Theo lớp"],
                ["exam", "Theo đề"],
                ["topic", "Theo chuyên đề"],
                ["wrong", "Câu thường sai"],
                ["rows", "Từng lượt làm"],
              ] as const
            ).map(([k, t]) => (
              <button key={k} onClick={() => setTab(k)} className={`rounded-lg px-3 py-1.5 text-sm font-medium ${tab === k ? "bg-violet-600 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 dark:bg-slate-900 dark:text-slate-300 dark:ring-slate-700"}`}>
                {t}
              </button>
            ))}
          </div>
          <div className="card overflow-x-auto">
            {tab === "student" && (
              <Table head={["Học sinh", "Lớp", "Số bài", "Điểm TB", "Cao nhất", "Tỉ lệ đúng"]} rows={r.byStudent.map((s) => [<span key="n"><b>{s.student}</b><br /><span className="text-xs text-slate-500">{s.email}</span></span>, s.classes, s.count, fmtScore(s.avg), fmtScore(s.best), `${Math.round(s.correctRate * 100)}%`])} />
            )}
            {tab === "class" && <Table head={["Lớp", "Lượt làm", "Điểm TB", "Cao nhất", "Thấp nhất", "Tỉ lệ đúng"]} rows={r.byClass.map((s) => [s.name, s.count, fmtScore(s.count ? s.avg : null), fmtScore(s.count ? s.best : null), fmtScore(s.count ? s.worst : null), `${Math.round(s.correctRate * 100)}%`])} />}
            {tab === "exam" && <Table head={["Đề/Bài luyện", "Lượt làm", "Điểm TB", "Cao nhất", "Thấp nhất", "Tỉ lệ đúng"]} rows={r.byExam.map((s) => [s.title, s.count, fmtScore(s.avg), fmtScore(s.best), fmtScore(s.worst), `${Math.round(s.correctRate * 100)}%`])} />}
            {tab === "topic" && (
              <div className="space-y-3 p-5">
                {r.byTopic.map((t) => (
                  <div key={t.key}>
                    <div className="mb-1 flex justify-between text-sm">
                      <span>{t.name}</span>
                      <span className="text-slate-500">
                        {Math.round(t.rate * 100)}% · {t.correct}/{t.total} câu đúng
                      </span>
                    </div>
                    <Bar value={t.rate} color={t.rate < 0.5 ? "bg-rose-500" : t.rate < 0.75 ? "bg-amber-500" : "bg-emerald-500"} />
                  </div>
                ))}
                {!r.byTopic.length && <p className="text-sm text-slate-500">Chưa có dữ liệu.</p>}
              </div>
            )}
            {tab === "wrong" && (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {r.frequentWrong.map((w) => (
                  <div key={w.key} className="p-4">
                    <div className="mb-1 text-xs text-slate-500">
                      {w.topicName} · sai {w.wrong}/{w.total} lượt ({Math.round(w.wrongRate * 100)}%) · {w.key.startsWith("tpl:") ? "dạng " + w.key.slice(4) : "câu ngân hàng"}
                    </div>
                    <MathText text={w.stem} className="text-sm" />
                  </div>
                ))}
                {!r.frequentWrong.length && <p className="p-4 text-sm text-slate-500">Chưa có dữ liệu.</p>}
              </div>
            )}
            {tab === "rows" && (
              <Table
                head={["Học sinh", "Đề/Bài luyện", "Điểm", "Đúng", "Thời gian", "Nộp lúc", ""]}
                rows={r.rows.map((x) => [x.student, x.title, fmtScore(x.score10), `${x.correct}/${x.total}`, `${x.durationMin} phút`, fmtDate(x.submittedAt), <Link key="l" href={`/result?id=${x.attemptId}`} className="text-brand-600">Xem bài</Link>])}
              />
            )}
          </div>
        </>
      )}
    </div>
  );
}

function Table({ head, rows }: { head: string[]; rows: React.ReactNode[][] }) {
  if (!rows.length) return <p className="p-5 text-sm text-slate-500">Chưa có dữ liệu cho bộ lọc này.</p>;
  return (
    <table className="w-full min-w-[640px] text-sm">
      <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500 dark:bg-slate-800/60">
        <tr>
          {head.map((h) => (
            <th key={h} className="px-4 py-3">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
        {rows.map((r, i) => (
          <tr key={i}>
            {r.map((c, j) => (
              <td key={j} className="px-4 py-3">
                {c}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<Spinner />}>
      <Reports />
    </Suspense>
  );
}
